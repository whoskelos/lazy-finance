import { expect, it } from 'vitest'
import { FOOD, LEISURE, openApp } from '@/app/testing/open-app'
import type { Transaction } from '../domain/transaction'

// Early on the current month, so it is always listed and never in the future.
const occurredAt = new Date(new Date().getFullYear(), new Date().getMonth(), 1, 0, 0, 1)
const EXPENSE: Transaction = {
  id: 't1', status: 'confirmed', type: 'expense', amount: 2399, accountId: 'leisure', categoryId: 'food',
  merchant: null, note: null, source: 'manual', occurredAt,
}

const open = async (options: Parameters<typeof openApp>[1] = {}) => {
  const app = await openApp('/', { signedIn: true, transactions: [EXPENSE], ...options })
  await app.wrapper.get('.movements button').trigger('click')
  return app
}

it('edits a saved movement, keeping its time when the date does not change', async () => {
  const app = await open()
  expect(app.wrapper.get('dialog h2').text()).toBe('Editar gasto')
  expect(app.wrapper.get<HTMLInputElement>('input[name=amount]').element.value).toBe('23,99')

  await app.wrapper.get('input[name=note]').setValue('Regalo invisible Iván')
  await app.wrapper.get('input[name=amount]').setValue('25')
  await app.submit()

  expect(app.data.transactions).toEqual([{ ...EXPENSE, amount: 2500, note: 'Regalo invisible Iván' }])
  expect(app.wrapper.get('[role=status]').text()).toBe('Gasto actualizado')
  expect(app.wrapper.get('main').text()).toContain('Comida · Regalo invisible Iván')
  expect(app.wrapper.find('dialog').exists()).toBe(false)
})

it('deletes a movement only after confirming', async () => {
  const app = await open()
  await app.press('Eliminar gasto')
  expect(app.data.transactions).toHaveLength(1)

  await app.press('Cancelar')
  await app.press('Eliminar gasto')
  await app.press('Sí, eliminar')

  expect(app.data.transactions).toEqual([])
  expect(app.wrapper.get('[role=status]').text()).toBe('Gasto eliminado')
  expect(app.wrapper.get('main').text()).toContain('Aún no hay gastos este mes.')
})

it('keeps the movement when deleting fails', async () => {
  const app = await open()
  app.data.isOffline = true
  await app.press('Eliminar gasto')
  await app.press('Sí, eliminar')

  expect(app.wrapper.get('[role=alert]').text()).toBe('No se pudo eliminar. Comprueba tu conexión y vuelve a probar.')
  expect(app.data.transactions).toHaveLength(1)
})

it('keeps an archived account and category when editing', async () => {
  const app = await open({
    accounts: [{ ...LEISURE, isArchived: true }], categories: [{ ...FOOD, isArchived: true }],
  })
  await app.submit()

  expect(app.data.transactions).toEqual([EXPENSE])
})

it('does not edit pending payments', async () => {
  const app = await openApp('/', {
    signedIn: true,
    transactions: [{
      ...EXPENSE, status: 'pending', source: 'applepay', accountId: null, suggestedCategoryId: null,
    }],
  })

  expect(app.wrapper.find('.movements button').exists()).toBe(false)
})

it('cannot delete while the changes are still being saved', async () => {
  const app = await open()
  await app.press('Eliminar gasto')
  app.data.updateGate = new Promise(() => {})
  await app.submit()
  await app.press('Sí, eliminar')

  expect(app.data.transactions).toHaveLength(1)
})
