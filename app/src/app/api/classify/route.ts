import { distinct, repair } from '@/lib/analysis'
import { MAX_IMAGE_BYTES, classifyReply, classifyRequest } from '@/lib/contracts'
import { checkImage, generateJson, route } from '@/lib/server/gemini'
import { CLASSIFY_PROMPT } from '@/lib/server/prompts'

/** Finds every garment in one photo and returns structured labels with a confidence for each field. */
export const POST = route(classifyRequest, 4_200_000, async ({ data, mimeType }, signal) => {
  checkImage(data, mimeType, MAX_IMAGE_BYTES)
  const reply = await generateJson({ system: CLASSIFY_PROMPT, schema: classifyReply, signal, temperature: .1, simple: true, repair, parts: [{ inlineData: { data, mimeType } }, { text: 'Catalogue the clothing in this photo.' }] })
  return { ...reply, items: distinct(reply.items) }
})
