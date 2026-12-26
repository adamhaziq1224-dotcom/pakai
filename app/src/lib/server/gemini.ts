import 'server-only'
import { ApiError, GoogleGenAI, ThinkingLevel, type Part } from '@google/genai'
import { z } from 'zod'
import type { ApiCode } from '../contracts'

/** Stable, fast model with image input and structured output. Override it with GEMINI_MODEL. */
export const DEFAULT_MODEL = 'gemini-3.5-flash-lite'
/** Takes over when the main model is busy or out of quota, since Google counts each model apart. Override it with GEMINI_BACKUP_MODEL. */
export const DEFAULT_BACKUP_MODEL = 'gemini-3.1-flash-lite'
const TIMEOUT_MS = 40_000
const RATE_LIMIT = 20
const RETRY_DELAY_MS = 1200

/** Used only for outfit pictures. Many free keys have no image quota. Override it with GEMINI_IMAGE_MODEL. */
export const DEFAULT_IMAGE_MODEL = 'gemini-3.1-flash-image'
const IMAGE_TIMEOUT_MS = 90_000

export const geminiModel = () => process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL
export const backupModel = () => process.env.GEMINI_BACKUP_MODEL?.trim() || DEFAULT_BACKUP_MODEL
export const imageModel = () => process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL
export const isConfigured = () => !!process.env.GEMINI_API_KEY?.trim()

export class RouteError extends Error {
  constructor(readonly code: ApiCode, readonly status: number) { super(code) }
}

type Client = InstanceType<typeof GoogleGenAI>
/** Runs one Gemini call with a single second attempt, and turns every failure into a typed error. Both attempts share one time limit. */
async function call(signal: AbortSignal, limit: number, model: string, backup: string | null, send: (client: Client, model: string, abort: AbortSignal) => ReturnType<Client['models']['generateContent']>) {
  if (!isConfigured()) throw new RouteError('missing_key', 503)
  const timeout = AbortSignal.timeout(limit)
  try {
    const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim(), vertexai: false }), attempt = (name: string) => send(client, name, AbortSignal.any([signal, timeout]))
    return await attempt(model).catch(async error => {
      const status = error instanceof ApiError ? error.status : 0, other = backup !== model ? backup : null
      if (other && (status === 429 || status === 503)) {
        console.warn(`Gemini main model is busy (status ${status}), using the backup model`)
        return attempt(other)
      }
      // Without a backup, one retry covers short spikes in demand on Google's side.
      if (status !== 503) throw error
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS))
      return attempt(model)
    })
  } catch (error) {
    if (signal.aborted) throw new RouteError('cancelled', 499)
    if (timeout.aborted) throw new RouteError('timeout', 504)
    const status = error instanceof ApiError ? error.status : 0
    // Only the status is logged. Prompts, photos and credentials never are.
    console.error(`Gemini request failed (status ${status || 'network'})`)
    // "limit: 0" means the plan has no quota at all for this model, so waiting does not help.
    if (status === 429 && /limit:\s*0\b/i.test((error as Error).message)) throw new RouteError('no_quota', 429)
    if (status === 429 || status === 503) throw new RouteError('rate_limited', 429)
    if (status === 401 || status === 403 || (error instanceof ApiError && /api key/i.test(error.message))) throw new RouteError('bad_key', 502)
    throw new RouteError('upstream', 502)
  }
}

const LIMITS = ['minimum', 'maximum', 'minItems', 'maxItems', 'minLength', 'maxLength', 'pattern']
/** Gemini refuses large schemas that also carry many limits. This keeps the shape, and zod still checks the limits. */
export function withoutLimits(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutLimits)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(Object.entries(value).filter(([k, v]) => !LIMITS.includes(k) || typeof v === 'object').map(([k, v]) => [k, withoutLimits(v)]))
}
export async function generateJson<S extends z.ZodType>(options: { system: string; parts: Part[]; schema: S; signal: AbortSignal; temperature?: number; simple?: boolean; repair?: (json: unknown) => unknown }): Promise<z.infer<S>> {
  const reply = await call(options.signal, TIMEOUT_MS, geminiModel(), backupModel(), (client, model, abortSignal) => client.models.generateContent({
    model, contents: [{ role: 'user', parts: options.parts }],
    config: {
      systemInstruction: options.system,
      responseMimeType: 'application/json',
      responseJsonSchema: options.simple ? withoutLimits(z.toJSONSchema(options.schema)) : z.toJSONSchema(options.schema),
      abortSignal,
      ...(options.temperature === undefined ? {} : { temperature: options.temperature }),
      ...(/^gemini-3/.test(model) ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
    },
  }))
  try {
    const json: unknown = JSON.parse(reply.text ?? '')
    return options.schema.parse(options.repair ? options.repair(json) : json)
  } catch {
    throw new RouteError('invalid_reply', 502)
  }
}
/** Generates one picture. Used only for the outfit model view. */
export async function generateImage(options: { parts: Part[]; signal: AbortSignal; aspectRatio: string }) {
  const reply = await call(options.signal, IMAGE_TIMEOUT_MS, imageModel(), null, (client, model, abortSignal) => client.models.generateContent({
    model, contents: [{ role: 'user', parts: options.parts }],
    config: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: options.aspectRatio }, abortSignal },
  }))
  const image = reply.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data)?.inlineData
  if (!image?.data || !image.mimeType) throw new RouteError('invalid_reply', 502)
  return { mimeType: image.mimeType, data: image.data }
}
/** Confirms the file signature, since the declared type comes from the browser. */
export function checkImage(data: string, type: string, maxBytes: number) {
  const bytes = Buffer.from(data, 'base64')
  const real = type === 'image/jpeg' ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : type === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP'
  if (bytes.length > maxBytes || !real) throw new RouteError('bad_request', 415)
}

let recent: number[] = []
export function resetRateLimit() { recent = [] }

/** Shared guards for every POST route: same origin, JSON, size, rate and typed errors. */
export function route<S extends z.ZodType>(schema: S, maxChars: number, handle: (input: z.infer<S>, signal: AbortSignal) => Promise<unknown>) {
  return async (request: Request) => {
    const headers = { 'Cache-Control': 'no-store' }
    try {
      const site = request.headers.get('sec-fetch-site')
      if ((site && site !== 'same-origin') || !request.headers.get('content-type')?.startsWith('application/json')) throw new RouteError('bad_request', 403)
      if (Number(request.headers.get('content-length') ?? 0) > maxChars) throw new RouteError('bad_request', 413)
      const body = await request.text()
      if (body.length > maxChars) throw new RouteError('bad_request', 413)
      let json: unknown
      try { json = JSON.parse(body) } catch { throw new RouteError('bad_request', 400) }
      const input = schema.safeParse(json)
      if (!input.success) throw new RouteError('bad_request', 400)
      if (!isConfigured()) throw new RouteError('missing_key', 503)
      recent = recent.filter(time => Date.now() - time < 60_000)
      if (recent.length >= RATE_LIMIT) throw new RouteError('rate_limited', 429)
      recent.push(Date.now())
      return Response.json(await handle(input.data, request.signal), { headers })
    } catch (error) {
      const known = error instanceof RouteError ? error : new RouteError('upstream', 500)
      return Response.json({ code: known.code }, { status: known.status === 499 ? 400 : known.status, headers })
    }
  }
}
export const clip = (value: string, length: number) => value.replace(/https?:\/\/\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, length)
export const clipText = (value: { en: string; ms: string }, length: number) => ({ en: clip(value.en, length), ms: clip(value.ms, length) })
