import { createClient } from 'npm:@supabase/supabase-js@2'
import { parseAmount } from './parse-amount.ts'
import { suggestCategory } from './suggest-category.ts'

// Provided by the Supabase Edge runtime: keeps working after the reply is sent.
declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void }

const MAX_TEXT_LENGTH = 200

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')!).default,
  { auth: { persistSession: false } },
)

Deno.serve(async (request) => {
  if (request.method !== 'POST') return reply(405, 'Método no permitido')

  const token = request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!token) return reply(401, 'Token no válido')

  const payload = await readPayload(request)
  if (!payload) return reply(400, 'Los datos del pago no son válidos')

  const amount = parseAmount(payload.amount)
  const { data: transactionId, error } = await supabase.rpc('ingest_payment', {
    p_token_hash: await sha256(token),
    p_amount: amount ?? 0,
    p_merchant: toText(payload.merchant),
    p_card_name: toText(payload.card),
    p_raw_payload: {
      amount: toText(payload.amount),
      merchant: toText(payload.merchant),
      card: toText(payload.card),
    },
  })

  if (error) {
    console.error('Could not save the payment', error.code, error.message)
    return reply(500, 'No se pudo guardar el gasto')
  }
  if (!transactionId) return reply(401, 'Token no válido')

  // The Shortcut must not wait for the AI, so this runs after the reply.
  const apiKey = Deno.env.get('GEMINI_API_KEY')
  if (apiKey) {
    const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite'
    EdgeRuntime.waitUntil(suggestCategory(supabase, { apiKey, model, fetch }, transactionId))
  }

  return reply(201, amount === null ? 'Gasto guardado. Revisa el importe' : 'Gasto guardado')
})

async function readPayload(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null
  } catch {
    return null
  }
}

function toText(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  return String(value).trim().slice(0, MAX_TEXT_LENGTH) || null
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function reply(status: number, message: string): Response {
  return Response.json({ message }, { status })
}
