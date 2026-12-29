import { expect, it } from 'vitest'
import { LEISURE, openApp } from '@/app/testing/open-app'

const plain = (text: string) => text.replace(/\s/g, ' ')

it('records an expense and shows it in the month', async () => {
  const app = await openApp('/', { signedIn: true })
  await app.press('Añadir gasto')

  // Only expense categories are offered.
  expect(app.wrapper.get('form').text()).toContain('Comida')
  expect(app.wrapper.get('form').text()).not.toContain('Nómina')

  await app.wrapper.get('input[name=amount]').setValue('12,50')
  await app.wrapper.get('input[value=food]').setValue(true)
  await app.submit()

  expect(app.data.transactions).toMatchObject([
    { type: 'expense', amount: 1250, categoryId: 'food', accountId: 'leisure' },
  ])
  expect(app.wrapper.find('form').exists()).toBe(false)
  expect(app.wrapper.get('[role=status]').text()).toBe('Gasto guardado')
  expect(plain(app.wrapper.get('main').text())).toContain('12,50 €')
  expect(app.wrapper.get('main').text()).toContain('Comida')
})

it('saves what the movement was and lists it next to the category', async () => {
  const app = await openApp('/', { signedIn: true })
  await app.press('Añadir gasto')
  await app.wrapper.get('input[name=amount]').setValue('23,99')
  await app.wrapper.get('input[value=food]').setValue(true)
  await app.wrapper.get('input[name=note]').setValue('  Regalo invisible Iván ')
  await app.submit()

  expect(app.data.transactions).toMatchObject([{ note: 'Regalo invisible Iván' }])
  expect(app.wrapper.get('main').text()).toContain('Comida · Regalo invisible Iván')
})

it('records an income without counting it as spent', async () => {
  const app = await openApp('/', { signedIn: true })
  await app.press('Añadir ingreso')
  await app.wrapper.get('input[name=amount]').setValue('1.850')
  await app.wrapper.get('input[value=salary]').setValue(true)
  await app.submit()

  expect(app.data.transactions).toMatchObject([{ type: 'income', amount: 185000, categoryId: 'salary' }])
  expect(app.wrapper.get('[role=status]').text()).toBe('Ingreso guardado')
  expect(plain(app.wrapper.get('main').text())).toContain('Gastado0,00 €')
  expect(plain(app.wrapper.get('main').text())).toContain('+1.850,00 €')
})

it.each(['0', '-5', 'abc'])('rejects the amount "%s"', async (amount) => {
  const app = await openApp('/', { signedIn: true })
  await app.press('Añadir gasto')
  await app.wrapper.get('input[name=amount]').setValue(amount)
  await app.wrapper.get('input[value=food]').setValue(true)
  await app.submit()

  expect(app.wrapper.get('[role=alert]').text()).toBe('Escribe un importe mayor que cero, por ejemplo 12,50.')
  expect(app.data.transactions).toEqual([])
})

it('keeps the form open when saving fails, so it can be retried', async () => {
  const app = await openApp('/', { signedIn: true })
  await app.press('Añadir gasto')
  await app.wrapper.get('input[name=amount]').setValue('5')
  await app.wrapper.get('input[value=food]').setValue(true)
  app.data.isOffline = true
  await app.submit()
  expect(app.wrapper.get('[role=alert]').text()).toBe('No se pudo guardar. Comprueba tu conexión y vuelve a probar.')

  app.data.isOffline = false
  await app.submit()
  expect(app.data.transactions).toHaveLength(1)
})

it('asks for an account first when there are none', async () => {
  const app = await openApp('/', { signedIn: true, accounts: [{ ...LEISURE, isArchived: true }] })
  await app.press('Añadir gasto')

  expect(app.wrapper.get('dialog').text()).toContain('Primero necesitas una cuenta.')
  expect(app.wrapper.find('form').exists()).toBe(false)
})

it('explains a loading failure and can retry', async () => {
  const app = await openApp('/login', { signedIn: false })
  app.data.isOffline = true
  app.emitSession(true)
  await expect.poll(() => app.wrapper.find('[role=alert]').exists()).toBe(true)
  expect(app.wrapper.get('[role=alert]').text()).toContain('No se pudieron cargar los datos.')
  expect(app.wrapper.text()).not.toContain('Aún no hay gastos')

  app.data.isOffline = false
  await app.press('Reintentar')
  expect(app.wrapper.text()).toContain('Aún no hay gastos este mes.')
})
