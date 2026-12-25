import type { z } from 'zod'
import { ANALYSIS_VERSION } from './analysis'
import { classifyReply, shoppingReply, styleReply, tryOnReply, type ApiCode, type ClassifyReply, type ShoppingRequest, type StyleRequest, type TryOnRequest } from './contracts'
import { getAnalysis, putAnalysis } from './db'
import { T } from './i18n'
import type { Text } from './types'

export class ApiFailure extends Error {
  constructor(readonly code: ApiCode) { super(code) }
}
/** The browser waits slightly longer than the server, so the server can report its own timeout. */
export const CLIENT_TIMEOUT_MS = 45_000

async function post<S extends z.ZodType>(path: string, body: unknown, schema: S, signal: AbortSignal, limit = CLIENT_TIMEOUT_MS): Promise<z.infer<S>> {
  const timeout = AbortSignal.timeout(limit)
  try {
    const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.any([signal, timeout]) })
    const json: unknown = await response.json().catch(() => null)
    if (!response.ok) throw new ApiFailure((json as { code?: ApiCode } | null)?.code ?? 'upstream')
    const reply = schema.safeParse(json)
    if (!reply.success) throw new ApiFailure('invalid_reply')
    return reply.data
  } catch (error) {
    if (error instanceof ApiFailure) throw error
    throw new ApiFailure(signal.aborted ? 'cancelled' : timeout.aborted ? 'timeout' : 'offline')
  }
}
export const requestStyle = (body: StyleRequest, signal: AbortSignal) => post('/api/style', body, styleReply, signal)
export const requestShopping = (body: ShoppingRequest, signal: AbortSignal) => post('/api/shopping', body, shoppingReply, signal)
export const requestTryOn = (body: TryOnRequest, signal: AbortSignal) => post('/api/tryon', body, tryOnReply, signal, 100_000)
const digest = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('')
/** Analyzes a photo, or returns the stored result when this exact photo was analyzed before. */
export async function requestClassify(body: { mimeType: string; data: string }, signal: AbortSignal, fresh = false): Promise<ClassifyReply> {
  // Hashing needs a secure page. Without one the photo is simply analyzed again.
  const key = globalThis.crypto?.subtle ? `${ANALYSIS_VERSION}|${await digest(body.data)}` : null
  const old = key && !fresh ? classifyReply.safeParse(await getAnalysis(key)) : null
  if (old?.success) return old.data
  const reply = await post('/api/classify', body, classifyReply, signal)
  if (key) void putAnalysis(key, reply)
  return reply
}
export async function fetchStatus(): Promise<boolean> {
  try { return (await (await fetch('/api/status', { signal: AbortSignal.timeout(8000) })).json()).configured === true } catch { return false }
}

const FAILURES: Record<ApiCode, Text> = {
  missing_key: T('Gemini is not set up on this server.', 'Gemini belum ditetapkan pada pelayan ini.'),
  no_quota: T('This Gemini key has no quota for this feature.', 'Kunci Gemini ini tiada kuota untuk ciri ini.'),
  bad_key: T('The Gemini key was rejected. Check the server settings.', 'Kunci Gemini ditolak. Semak tetapan pelayan.'),
  rate_limited: T('Gemini is busy or over its limit. Try again in a minute.', 'Gemini sibuk atau melebihi had. Cuba lagi sebentar lagi.'),
  timeout: T('Gemini took too long to reply.', 'Gemini mengambil masa terlalu lama.'),
  invalid_reply: T('Gemini gave an answer that did not match your wardrobe.', 'Jawapan Gemini tidak sepadan dengan almari anda.'),
  upstream: T('Gemini is unavailable right now.', 'Gemini tidak tersedia sekarang.'),
  bad_request: T('This request could not be sent.', 'Permintaan ini tidak dapat dihantar.'),
  offline: T('No connection to the server.', 'Tiada sambungan ke pelayan.'),
  cancelled: T('Request cancelled.', 'Permintaan dibatalkan.'),
}
export const failureText = (code: ApiCode) => FAILURES[code]
export const failureCode = (error: unknown): ApiCode => (error instanceof ApiFailure ? error.code : 'upstream')
