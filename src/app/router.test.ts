import { flushPromises } from '@vue/test-utils'
import { expect, it, vi, afterEach } from 'vitest'
import { openApp } from './testing/open-app'

async function submitLogin(wrapper: Awaited<ReturnType<typeof openApp>>['wrapper']) {
  await wrapper.get('input[type=email]').setValue('ana@example.com')
  await wrapper.get('input[type=password]').setValue(' secret ')
  await wrapper.get('form').trigger('submit')
}

it('sends signed-out visitors to the login page without showing any data', async () => {
  const app = await openApp('/')

  expect(app.page()).toBe('login')
  expect(app.wrapper.text()).not.toContain('Resumen del mes')
})

it('restores a stored session and skips the login page', async () => {
  const app = await openApp('/login', { signedIn: true })

  expect(app.page()).toBe('overview')
  expect(app.wrapper.text()).toContain('Resumen del mes')
})

it('stays on the requested page when the session is restored', async () => {
  const app = await openApp('/settings', { signedIn: true })

  expect(app.page()).toBe('settings')
})

it('opens the overview after signing in, with the password untouched', async () => {
  const app = await openApp('/')
  await submitLogin(app.wrapper)

  await expect.poll(() => app.page()).toBe('overview')
  expect(app.attempts).toEqual([{ email: 'ana@example.com', password: ' secret ' }])
})

it.each([
  ['invalid-credentials', 'El correo o la contraseña no son correctos.'],
  ['too-many-attempts', 'Demasiados intentos. Espera unos minutos y vuelve a probar.'],
  ['unavailable', 'No se pudo conectar. Comprueba tu conexión y vuelve a probar.'],
] as const)('explains a failed sign-in: %s', async (signInResult, message) => {
  const app = await openApp('/', { signInResult })
  await submitLogin(app.wrapper)
  await flushPromises()

  expect(app.wrapper.get('[role=alert]').text()).toBe(message)
  expect(app.page()).toBe('login')
  expect(app.wrapper.get('button').attributes('disabled')).toBeUndefined()
})

it('returns to the login page after signing out', async () => {
  const app = await openApp('/', { signedIn: true })
  await app.press('Ajustes')
  await expect.poll(() => app.page()).toBe('settings')
  await flushPromises()
  await app.press('Cerrar sesión')

  await expect.poll(() => app.page()).toBe('login')
})

it('returns to the login page when the session expires', async () => {
  const app = await openApp('/', { signedIn: true })
  app.emitSession(false)

  await expect.poll(() => app.page()).toBe('login')
})

afterEach(() => vi.unstubAllGlobals())

it('reloads into a page whose code a new release has removed', async () => {
  const assign = vi.fn()
  vi.stubGlobal('location', { assign })
  const app = await openApp('/', { signedIn: true })
  app.router.addRoute({
    path: '/settings', name: 'settings',
    component: () => Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
  })

  await app.press('Ajustes')

  expect(assign).toHaveBeenCalledWith('/settings')
})
