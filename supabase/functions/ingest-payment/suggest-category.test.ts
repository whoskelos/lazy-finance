import { expect, it, vi } from 'vitest'
import { suggestCategory } from './suggest-category.ts'

const CONTEXT = {
  merchant: 'Panadería',
  categories: [{ id: 'food', name: 'Comida' }, { id: 'home', name: 'Casa' }],
  examples: [{ merchant: 'mercadona', category: 'Comida' }],
}

const answer = (text: string) => Response.json({
  status: 'completed',
  steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text }] }],
})

function setup(response: Response, context: unknown = CONTEXT) {
  type Rpc = (name: string, args: object) => Promise<{ data: unknown, error: null }>
  const rpc = vi.fn<Rpc>(async (name) => ({ data: name === 'suggestion_context' ? context : null, error: null }))
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => response)
  const run = () => suggestCategory({ rpc }, { apiKey: 'key', model: 'model', fetch }, 'p1')
  return { rpc, fetch, run }
}

it('asks Gemini without storing the request and saves a confident answer', async () => {
  const { rpc, fetch, run } = setup(answer('{"category":"Comida","confidence":0.8}'))

  await run()

  const [url, init] = fetch.mock.calls[0]
  const body = JSON.parse(init.body as string)
  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions')
  expect(init.headers).toMatchObject({ 'x-goog-api-key': 'key' })
  expect(body).toMatchObject({ model: 'model', store: false })
  expect(body.input).toContain('Panadería')
  expect(body.response_format.schema.properties.category.enum).toEqual(['Comida', 'Casa'])
  expect(rpc).toHaveBeenLastCalledWith('save_ai_suggestion',
    { p_transaction_id: 'p1', p_category_id: 'food', p_confidence: 0.8 })
})

it.each([
  ['an unsure answer', '{"category":"Comida","confidence":0.59}'],
  ['an unknown category', '{"category":"Viajes","confidence":0.9}'],
  ['an impossible confidence', '{"category":"Comida","confidence":7}'],
  ['no JSON', 'Comida'],
])('suggests nothing for %s', async (_case, text) => {
  const { rpc, run } = setup(answer(text))

  await run()

  expect(rpc).toHaveBeenCalledTimes(1)
})

it('suggests nothing when Gemini fails', async () => {
  const { rpc, run } = setup(new Response('Quota exceeded', { status: 429 }))

  await expect(run()).resolves.toBeUndefined()

  expect(rpc).toHaveBeenCalledTimes(1)
})

it('does not call Gemini for a payment that needs no suggestion', async () => {
  const { fetch, run } = setup(answer('{}'), null)

  await run()

  expect(fetch).not.toHaveBeenCalled()
})

it('logs the state of a reply that brings no text', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { rpc, run } = setup(Response.json({ status: 'incomplete', steps: [] }))

  await run()

  expect(log).toHaveBeenCalledWith('Could not suggest a category', 'Gemini returned no text (incomplete)')
  expect(rpc).toHaveBeenCalledTimes(1)
  log.mockRestore()
})
