import { expect, it } from 'vitest'
import { openApp } from '@/app/testing/open-app'
import { version } from '../../../../package.json'

const openSettings = () => openApp('/settings', { signedIn: true })

it('creates an account with a negative starting balance', async () => {
  const app = await openSettings()
  await app.press('Añadir cuenta')
  await app.wrapper.get('input[name=name]').setValue('  Tarjeta  ')
  await app.wrapper.get('select[name=type]').setValue('cash')
  await app.wrapper.get('input[name=initialBalance]').setValue('-20,50')
  await app.submit()

  expect(app.data.accounts.at(-1)).toMatchObject({ name: 'Tarjeta', type: 'cash', initialBalance: -2050 })
  expect(app.wrapper.get('main').text()).toContain('Tarjeta')
})

it('edits, archives and restores an account', async () => {
  const app = await openSettings()
  await app.press('Editar Ocio')
  await app.wrapper.get('input[name=name]').setValue('Diario')
  await app.submit()
  expect(app.data.accounts[0]).toMatchObject({ id: 'leisure', name: 'Diario', type: 'leisure' })

  await app.press('Editar Diario')
  await app.press('Archivar cuenta')
  expect(app.data.accounts[0].isArchived).toBe(true)

  await app.press('Restaurar Diario')
  expect(app.data.accounts[0].isArchived).toBe(false)
})

it('creates a category with its icon and color', async () => {
  const app = await openSettings()
  await app.press('Añadir categoría de gasto')
  await app.wrapper.get('input[name=name]').setValue('Coche')
  await app.wrapper.get('input[name=icon][value=car]').setValue(true)
  await app.wrapper.get('input[name=color][value="#6FA8DC"]').setValue(true)
  await app.submit()

  expect(app.data.categories.at(-1)).toMatchObject({
    name: 'Coche', type: 'expense', icon: 'car', color: '#6FA8DC',
  })
})

it('edits and archives a category, keeping its type', async () => {
  const app = await openSettings()
  await app.press('Editar Nómina')
  await app.wrapper.get('input[name=name]').setValue('Sueldo')
  await app.submit()
  expect(app.data.categories[1]).toMatchObject({ name: 'Sueldo', type: 'income', icon: 'wallet', color: '#83D6B2' })

  await app.press('Editar Sueldo')
  await app.press('Archivar categoría')
  expect(app.data.categories[1].isArchived).toBe(true)
})

it('explains a repeated category name', async () => {
  const app = await openSettings()
  await app.press('Añadir categoría de gasto')
  await app.wrapper.get('input[name=name]').setValue('Comida')
  await app.submit()

  expect(app.wrapper.get('[role=alert]').text()).toBe('Ya tienes una categoría con ese nombre.')
})

it('shows which version is running', async () => {
  const app = await openSettings()

  expect(app.wrapper.get('main').text()).toContain(`Versión ${version}`)
})
