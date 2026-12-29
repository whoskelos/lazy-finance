import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { LEISURE, openApp, type App } from '@/app/testing/open-app'

const SAVINGS = { ...LEISURE, id: 'savings', name: 'Ahorro' }
const open = (options: Parameters<typeof openApp>[1] = {}) =>
  openApp('/settings', { signedIn: true, accounts: [LEISURE, SAVINGS], ...options })

const section = (app: App) => app.wrapper.get('.cards')
const picker = (app: App, card: string) => section(app).get<HTMLSelectElement>(`select[aria-label="Cuenta de ${card}"]`)

it('explains how cards show up before any payment', async () => {
  const app = await open()

  expect(section(app).text()).toContain('aparecerán aquí')
})

it('links a card seen in a payment to an account', async () => {
  const app = await open({ cardNames: ['Trade Republic'] })
  expect(picker(app, 'Trade Republic').element.value).toBe('')

  await picker(app, 'Trade Republic').setValue('savings')
  await flushPromises()

  expect(app.data.cards).toEqual([expect.objectContaining({ name: 'Trade Republic', accountId: 'savings' })])
  expect(picker(app, 'Trade Republic').element.value).toBe('savings')
  expect(app.wrapper.get('.toast[role=status]').text()).toBe('Tarjeta vinculada')
})

it('changes and removes a link, keeping the card listed', async () => {
  const app = await open({ cardNames: ['Visa'], cards: [{ id: 'c1', name: 'Visa', accountId: 'leisure' }] })

  await picker(app, 'Visa').setValue('savings')
  await flushPromises()
  expect(app.data.cards[0].accountId).toBe('savings')

  await app.press('Desvincular Visa')

  expect(app.data.cards).toEqual([])
  expect(picker(app, 'Visa').element.value).toBe('')
})

it('shows what was saved when a link fails', async () => {
  const app = await open({ cardNames: ['Visa'] })
  app.data.isOffline = true

  await picker(app, 'Visa').setValue('savings')
  await flushPromises()

  // Offline, what was saved cannot be read either.
  expect(section(app).get('[role=alert]').text()).toContain('No se pudieron cargar')
  app.data.isOffline = false
  await app.press('Reintentar')
  expect(picker(app, 'Visa').element.value).toBe('')
})

it('marks a linked account that is archived, as payments ignore it', async () => {
  const app = await open({
    accounts: [{ ...LEISURE, isArchived: true }, SAVINGS], cardNames: ['Visa'],
    cards: [{ id: 'c1', name: 'Visa', accountId: 'leisure' }],
  })

  expect(picker(app, 'Visa').text()).toContain('Ocio (archivada)')
})

it('keeps the picker in place after a successful change', async () => {
  const app = await open({ cardNames: ['Visa'] })
  const before = picker(app, 'Visa').element

  await picker(app, 'Visa').setValue('savings')
  await flushPromises()

  expect(picker(app, 'Visa').element).toBe(before)
})
