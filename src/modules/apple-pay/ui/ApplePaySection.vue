<script setup lang="ts">
import { getCurrentScope, onScopeDispose, ref } from 'vue'
import LoadError from '@/shared/ui/LoadError.vue'
import { injectRequired } from '@/shared/vue/inject-required'
import { useLoader } from '@/shared/vue/use-loader'
import { useSubmission } from '@/shared/vue/use-submission'
import { useToast } from '@/shared/vue/use-toast'
import { useIngestTokenChanges } from '../application/ingest-token-changes'
import { ingestTokenRepositoryKey } from '../application/ingest-token-key'
import type { IngestToken } from '../domain/ingest-token'

const repository = injectRequired(ingestTokenRepositoryKey)
const changes = useIngestTokenChanges()
const { showToast, showError } = useToast()

let isGone = false
if (getCurrentScope()) onScopeDispose(() => { isGone = true })

const active = ref<IngestToken | null>(null)
/** Kept only while this screen is open: it cannot be read again. */
const issued = ref('')
const confirming = ref<'replace' | 'revoke'>()
const copied = ref('')

const { state, load } = useLoader(async () => {
  active.value = await repository.active()
})
const { errorMessage, submit } = useSubmission()

const formatDate = (date: Date) =>
  date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

/** A failed change may still have been saved, so the screen reads it again. */
const change = (action: () => Promise<void>) => submit(() => changes.run(async () => {
  issued.value = ''
  confirming.value = undefined
  copied.value = ''
  try {
    await action()
  } catch (error) {
    await load()
    throw error
  }
}))

const generate = () => change(async () => {
  issued.value = await repository.create()
  active.value = { createdAt: new Date(), lastUsedAt: null }
  if (isGone) showError('Se generó un token, pero saliste antes de copiarlo. Genera otro en Ajustes.')
  else showToast('Token generado')
})

const revoke = () => change(async () => {
  await repository.revoke()
  active.value = null
  showToast('Token revocado')
})

async function copy(label: string, value: string) {
  try {
    await navigator.clipboard.writeText(value)
    copied.value = `${label} copiado`
  } catch {
    copied.value = 'No se pudo copiar. Mantén pulsado el texto para copiarlo.'
  }
}
</script>

<template>
  <section class="apple-pay">
    <h2 class="apple-pay__title">Apple Pay</h2>
    <p class="apple-pay__muted">Un Atajo del iPhone usa este token para registrar tus pagos. Solo permite crear gastos.</p>

    <LoadError v-if="state === 'failed'" @retry="load" />
    <p v-else-if="state === 'loading'">Cargando…</p>
    <template v-else>
      <p v-if="!active">Sin token. Genera uno para conectar el Atajo.</p>
      <p v-else>
        Token activo desde el {{ formatDate(active.createdAt) }}.
        {{ active.lastUsedAt ? `Último pago recibido el ${formatDate(active.lastUsedAt)}.` : 'Aún no ha recibido ningún pago.' }}
      </p>

      <div v-if="issued" class="apple-pay__issued">
        <p><strong>Solo se muestra ahora.</strong> Cópialo en el Atajo antes de salir.</p>
        <p class="apple-pay__label">URL</p>
        <code class="apple-pay__value">{{ repository.endpoint }}</code>
        <button class="link-button" type="button" @click="copy('URL', repository.endpoint)">Copiar URL</button>
        <p class="apple-pay__label">Cabecera Authorization</p>
        <code class="apple-pay__value">Bearer {{ issued }}</code>
        <button class="link-button" type="button" @click="copy('Token', `Bearer ${issued}`)">Copiar token</button>
        <p class="apple-pay__muted" role="status">{{ copied }}</p>
      </div>

      <button v-if="!active" class="primary-button" type="button" :disabled="changes.isPending" @click="generate">
        Generar token
      </button>
      <div v-else-if="confirming" class="apple-pay__confirm">
        <p>
          {{ confirming === 'replace'
            ? 'El token actual dejará de funcionar y tendrás que actualizar el Atajo.'
            : 'El Atajo dejará de registrar pagos.' }}
        </p>
        <button
          class="primary-button" type="button" :disabled="changes.isPending"
          @click="confirming === 'replace' ? generate() : revoke()"
        >{{ confirming === 'replace' ? 'Sí, reemplazar' : 'Sí, revocar' }}</button>
        <button class="link-button" type="button" @click="confirming = undefined">Cancelar</button>
      </div>
      <div v-else class="apple-pay__actions">
        <button
          class="link-button" type="button" :disabled="changes.isPending" @click="confirming = 'replace'"
        >Generar otro token</button>
        <button
          class="link-button" type="button" :disabled="changes.isPending" @click="confirming = 'revoke'"
        >Revocar token</button>
      </div>
      <p v-if="errorMessage" class="form__error" role="alert">{{ errorMessage }}</p>

      <details>
        <summary class="apple-pay__summary">Cómo configurar el Atajo</summary>
        <p class="apple-pay__label">URL</p>
        <code class="apple-pay__value">{{ repository.endpoint }}</code>
        <button class="link-button" type="button" @click="copy('URL', repository.endpoint)">Copiar URL</button>
        <p v-if="!issued" class="apple-pay__muted" role="status">{{ copied }}</p>
        <ol class="apple-pay__steps">
          <li>En <strong>Atajos</strong>, abre <strong>Automatización</strong>, pulsa <strong>+</strong> y elige <strong>Transacción</strong> (o <strong>Wallet</strong>).</li>
          <li>Selecciona tus tarjetas y marca <strong>Ejecutar inmediatamente</strong>.</li>
          <li>Añade <strong>Obtener contenido de URL</strong> con la URL, método <strong>POST</strong> y la cabecera <strong>Authorization</strong>.</li>
          <li>En el cuerpo, elige <strong>JSON</strong> y crea tres campos de texto: <code>amount</code> (importe), <code>merchant</code> (comercio) y <code>card</code> (tarjeta).</li>
          <li>Añade una notificación que muestre el resultado.</li>
        </ol>
      </details>
    </template>
  </section>
</template>

<style scoped>
.apple-pay {
  margin-top: 32px;
}

.apple-pay__title {
  margin: 0 0 8px;
  font-size: 1.25rem;
}

.apple-pay__muted,
.apple-pay__label {
  color: var(--color-text-muted);
}

.apple-pay__label {
  margin-bottom: 4px;
}

.apple-pay__issued {
  margin-bottom: 16px;
  padding: 4px 14px;
  border: 1px solid var(--color-accent);
  border-radius: 12px;
}

.apple-pay__value {
  display: block;
  overflow-wrap: anywhere;
  user-select: all;
}

.apple-pay__actions {
  display: flex;
  flex-wrap: wrap;
  column-gap: 24px;
}

.apple-pay__confirm {
  display: grid;
  justify-items: start;
  gap: 8px;
}

.apple-pay__summary {
  min-height: 44px;
  color: var(--color-text-muted);
  line-height: 44px;
}

.apple-pay__steps {
  display: grid;
  gap: 8px;
  margin: 0;
  padding-left: 20px;
}
</style>
