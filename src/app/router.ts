import { createRouter, type RouterHistory } from 'vue-router'
import { useSessionStore } from '@/modules/auth/application/session-store'
import LoginPage from '@/modules/auth/ui/LoginPage.vue'

export function createAppRouter(history: RouterHistory) {
  const router = createRouter({
    history,
    routes: [
      {
        path: '/',
        name: 'overview',
        component: () => import('@/modules/overview/ui/OverviewPage.vue'),
      },
      {
        path: '/login',
        name: 'login',
        // Loaded up front, so private data leaves the screen as soon as the session ends.
        component: LoginPage,
      },
      {
        path: '/settings',
        name: 'settings',
        component: () => import('@/modules/settings/ui/SettingsPage.vue'),
      },
      { path: '/:unknownPath(.*)*', redirect: { name: 'overview' } },
    ],
  })

  // Every page except login is private.
  router.beforeEach(async (to) => {
    const session = useSessionStore()
    await session.ready

    if (!session.isSignedIn && to.name !== 'login') return { name: 'login' }
    if (session.isSignedIn && to.name === 'login') return { name: 'overview' }
  })

  // A release renames the files of each page, so an app left open cannot load the old ones.
  // Loading the address again fetches the new version. The first page is left alone to avoid loops.
  router.onError((_error, to, from) => {
    if (from.matched.length) window.location.assign(to.fullPath)
  })

  return router
}
