import { geminiModel, imageModel, isConfigured } from '@/lib/server/gemini'

export const dynamic = 'force-dynamic'
export function GET() {
  const configured = isConfigured()
  return Response.json({ configured, model: configured ? geminiModel() : null, imageModel: configured ? imageModel() : null }, { headers: { 'Cache-Control': 'no-store' } })
}
