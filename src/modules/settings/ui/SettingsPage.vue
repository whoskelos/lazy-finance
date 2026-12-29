<script setup lang="ts">
import { ChevronLeft } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import ApplePaySection from '@/modules/apple-pay/ui/ApplePaySection.vue'
import { useAccountsStore } from '@/modules/accounts/application/accounts-store'
import AccountsSection from '@/modules/accounts/ui/AccountsSection.vue'
import CardsSection from '@/modules/accounts/ui/CardsSection.vue'
import SignOutButton from '@/modules/auth/ui/SignOutButton.vue'
import { useCategoriesStore } from '@/modules/categories/application/categories-store'
import CategoriesSection from '@/modules/categories/ui/CategoriesSection.vue'
import LoadError from '@/shared/ui/LoadError.vue'
import { useLoader } from '@/shared/vue/use-loader'

const version = __APP_VERSION__
const accounts = useAccountsStore()
const categories = useCategoriesStore()

const { state, load } = useLoader(() => Promise.all([accounts.load(), categories.load()]))
</script>

<template>
  <main class="settings">
    <RouterLink class="settings__back" :to="{ name: 'overview' }">
      <ChevronLeft :size="20" aria-hidden="true" />Volver
    </RouterLink>
    <h1 class="settings__title">Ajustes</h1>
    <LoadError v-if="state === 'failed'" @retry="load" />
    <p v-else-if="state === 'loading'">Cargando…</p>
    <template v-else>
      <AccountsSection />
      <CardsSection />
      <CategoriesSection type="expense" />
      <CategoriesSection type="income" />
      <ApplePaySection />
    </template>
    <SignOutButton class="settings__sign-out" />
    <p class="settings__version">Versión {{ version }}</p>
  </main>
</template>

<style scoped>
.settings {
  max-width: var(--app-max-width);
  margin-inline: auto;
  padding: max(12px, env(safe-area-inset-top)) var(--page-gutter)
    max(32px, env(safe-area-inset-bottom));
}

.settings__back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  margin-left: -4px; /* Optical alignment of the chevron with the gutter. */
  padding-right: 8px;
  color: var(--color-text-muted);
  text-decoration: none;
}

.settings__title {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 650;
}

.settings__version {
  margin: 16px 0 0;
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.settings__sign-out {
  margin-top: 40px;
}
</style>
