import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { useToast } from '@/shared/vue/use-toast'
import { openApp, type App } from '@/app/testing/open-app'
import type { Transaction } from '@/modules/transactions/domain/transaction'

const toast = (app: App) => app.wrapper.get('.toast[role=status]').text()
const errorToast = (app: App) => app.wrapper.find('.toast--error')
const gate = () => {
  let release = () => {}
  const promise = new Promise<void>((resolve) => { release = resolve })
  return { promise, release }
}
const closeSheet = async (app: App) => {
  app.wrapper.get('dialog').element.dispatchEvent(new Event('close'))
  await flushPromises()
}
const comeBack = async () => {
  document.dispatchEvent(new Event('visibilitychange'))
  await flushPromises()
}
const payment = (): Transaction => ({
  id: 'p1', status: 'pending', type: 'expense', amount: 135, accountId: null, suggestedCategoryId: null,
  merchant: 'Panadería', note: null, source: 'applepay', occurredAt: new Date(),
})

async function startSaving(app: App) {
  const saving = gate()
  app.data.saveGate = saving.promise
  await app.press('Añadir cuenta')
  await app.wrapper.get('input[name=name]').setValue('Hucha')
  await app.submit()
  return saving
}

it('reports a save that fails after its form was closed, until dismissed', async () => {
  const app = await openApp('/settings', { signedIn: true })
  const saving = await startSaving(app)
  await closeSheet(app)

  app.data.isOffline = true
  saving.release()
  await flushPromises()

  expect(errorToast(app).attributes('role')).toBe('alert')
  expect(errorToast(app).text()).toContain('No se pudo guardar')
  await app.press('Cerrar aviso')
  expect(errorToast(app).exists()).toBe(false)
})

it('keeps the error in the form while the form is open', async () => {
  const app = await openApp('/settings', { signedIn: true })
  const saving = await startSaving(app)

  app.data.isOffline = true
  saving.release()
  await flushPromises()

  expect(app.wrapper.get('dialog [role=alert]').text()).toContain('No se pudo guardar')
  expect(errorToast(app).exists()).toBe(false)
})

it('confirms changes to accounts and categories', async () => {
  const app = await openApp('/settings', { signedIn: true })
  await app.press('Editar Ocio')
  await app.submit()
  expect(toast(app)).toBe('Cuenta actualizada')

  await app.press('Editar Comida')
  await app.press('Archivar categoría')
  expect(toast(app)).toBe('Categoría archivada')

  await app.press('Restaurar Comida')
  expect(toast(app)).toBe('Restaurado: Comida')
})

it('confirms changes to the token, and warns about one that was never seen', async () => {
  const app = await openApp('/settings', { signedIn: true })
  await app.press('Generar token')
  expect(toast(app)).toBe('Token generado')
  await app.press('Revocar token')
  await app.press('Sí, revocar')
  expect(toast(app)).toBe('Token revocado')

  const creating = gate()
  app.data.tokenGate = creating.promise
  await app.press('Generar token')
  await app.router.push({ name: 'overview' })
  creating.release()
  await flushPromises()

  expect(errorToast(app).text()).toContain('saliste antes de copiarlo')
})

it('shows the payments that arrived while the app was in the background', async () => {
  const app = await openApp('/', { signedIn: true })
  app.data.transactions.push(payment())

  await comeBack()

  expect(app.wrapper.text()).toContain('1 pago por confirmar')
})

it('says when it could not refresh, keeping what was on screen', async () => {
  const app = await openApp('/', { signedIn: true, transactions: [payment()] })
  app.data.isOffline = true

  await comeBack()

  expect(errorToast(app).text()).toContain('No se pudo actualizar')
  expect(app.wrapper.text()).toContain('1 pago por confirmar')
})

it('does not lose a movement saved while a refresh is in flight', async () => {
  const app = await openApp('/', { signedIn: true })
  const listing = gate()
  app.data.listGate = listing.promise
  await comeBack()

  await app.press('Añadir gasto')
  await app.wrapper.get('input[name=amount]').setValue('5')
  await app.wrapper.get('input[name=category][value=food]').setValue(true)
  await app.submit()
  listing.release()
  await flushPromises()

  expect(app.wrapper.get('.summary dl').text()).toContain('5,00')
  expect(app.wrapper.text()).toContain('Comida')
})

it('moves to the new month when the app comes back after it started', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 31, 23, 0))
  const app = await openApp('/', { signedIn: true })
  app.data.transactions.push({ ...payment(), occurredAt: new Date(2027, 0, 1, 9) } as Transaction)

  vi.setSystemTime(new Date(2027, 0, 1, 10, 0))
  await comeBack()

  expect(app.wrapper.text()).toContain('Enero 2027')
  expect(app.wrapper.text()).toContain('1 pago por confirmar')
  vi.useRealTimers()
})

it('clears the refresh warning once a refresh works, without hiding other errors', async () => {
  const app = await openApp('/', { signedIn: true })
  app.data.isOffline = true
  await comeBack()
  app.data.isOffline = false
  await comeBack()
  expect(errorToast(app).exists()).toBe(false)

  useToast().showError('No se pudo guardar.')
  app.data.isOffline = true
  await comeBack()
  await flushPromises()
  expect(errorToast(app).text()).toContain('No se pudo guardar')
})

it('forgets errors when the session ends', async () => {
  const app = await openApp('/', { signedIn: true })
  useToast().showError('No se pudo guardar.')

  app.emitSession(false)
  await flushPromises()

  expect(errorToast(app).exists()).toBe(false)
})
