<script setup lang="ts">
import { computed, ref } from 'vue'
import LoadError from '@/shared/ui/LoadError.vue'
import { injectRequired } from '@/shared/vue/inject-required'
import { useLoader } from '@/shared/vue/use-loader'
import { useSubmission } from '@/shared/vue/use-submission'
import { useToast } from '@/shared/vue/use-toast'
import { useAccountsStore } from '../application/accounts-store'
import { cardRepositoryKey } from '../application/card-repository-key'
import type { Card } from '../domain/card'

const repository = injectRequired(cardRepositoryKey)
const accounts = useAccountsStore()
const { showToast } = useToast()
const { errorMessage, isSubmitting, submit } = useSubmission()

const cards = ref<Card[]>([])
const seen = ref<string[]>([])
/** Redraws the pickers, so a failed change does not stay selected. */
const attempt = ref(0)

const { state, load } = useLoader(async () => {
  [cards.value, seen.value] = await Promise.all([repository.list(), repository.seenNames()])
})

const rows = computed(() => [...new Set([...cards.value.map((card) => card.name), ...seen.value])]
  .sort((a, b) => a.localeCompare(b, 'es'))
  .map((name) => ({ name, card: cards.value.find((card) => card.name === name) })))

/** Archived accounts stay offered only to the card that already uses them. */
const accountsFor = (card?: Card) =>
  accounts.accounts.filter((account) => !account.isArchived || account.id === card?.accountId)

const change = (action: () => Promise<void>) => submit(async () => {
  try {
    await action()
  } catch (error) {
    // Part of it may have been saved.
    await load()
    attempt.value++
    throw error
  }
})

function link(name: string, accountId: string) {
  return change(async () => {
    const linked = await repository.link(name, accountId)
    cards.value = [...cards.value.filter((card) => card.name !== name), linked]
    showToast('Tarjeta vinculada')
  })
}

const unlink = (card: Card) => change(async () => {
  await repository.unlink(card.id)
  cards.value = cards.value.filter(({ id }) => id !== card.id)
  // It stays listed, ready to be linked again.
  seen.value = [...new Set([...seen.value, card.name])]
  showToast('Tarjeta desvinculada')
})
</script>

<template>
  <section class="cards">
    <h2 class="cards__title">Tarjetas de Apple Pay</h2>
    <LoadError v-if="state === 'failed'" @retry="load" />
    <p v-else-if="state === 'loading'">Cargando…</p>
    <p v-else-if="!rows.length" class="cards__empty">
      Las tarjetas aparecerán aquí cuando llegue un pago con su nombre en el campo <code>card</code> del Atajo.
    </p>
    <ul v-else class="cards__list">
      <li v-for="{ name, card } in rows" :key="`${name}-${attempt}`" class="cards__row">
        <span class="cards__name">{{ name }}</span>
        <select
          class="field__control" :aria-label="`Cuenta de ${name}`" :value="card?.accountId ?? ''"
          :disabled="isSubmitting" @change="link(name, ($event.target as HTMLSelectElement).value)"
        >
          <option value="" disabled>Elige una cuenta</option>
          <option v-for="account in accountsFor(card)" :key="account.id" :value="account.id">
            {{ account.name }}{{ account.isArchived ? ' (archivada)' : '' }}
          </option>
        </select>
        <button
          v-if="card" class="link-button cards__unlink" type="button" :aria-label="`Desvincular ${name}`"
          :disabled="isSubmitting" @click="unlink(card)"
        >Desvincular</button>
      </li>
    </ul>
    <p v-if="errorMessage" class="form__error" role="alert">{{ errorMessage }}</p>
  </section>
</template>

<style scoped>
.cards {
  margin-top: 32px;
}

.cards__title {
  margin: 0 0 8px;
  font-size: 1.25rem;
}

.cards__empty {
  margin: 0;
  color: var(--color-text-muted);
}

.cards__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.cards__row {
  display: grid;
  gap: 8px;
  padding: 12px 0;
  border-top: 1px solid var(--color-border);
}

.cards__name {
  overflow-wrap: anywhere;
}

.cards__unlink {
  justify-self: start;
}
</style>
