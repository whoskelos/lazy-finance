<script setup lang="ts">
import { computed } from 'vue'
import { formatEuros, type Cents } from '@/shared/money/money'

const { spent, available, total, share, availableLabel } = defineProps<{
  availableLabel: string
  spent: Cents
  available: Cents
  total: Cents
  share: number
}>()

const percentage = computed(() => Math.round(share * 100))
</script>

<template>
  <section class="summary" aria-label="Resumen de la cuenta">
    <div class="summary__ring">
      <!-- The path length is 100, so the dash is the percentage itself. -->
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle class="summary__track" cx="50" cy="50" r="42" />
        <circle
          v-if="percentage" class="summary__arc" cx="50" cy="50" r="42" pathLength="100"
          :stroke-dasharray="`${percentage} 100`"
        />
      </svg>
      <p class="summary__percentage"><strong>{{ percentage }} %</strong>gastado</p>
    </div>
    <dl class="summary__figures">
      <div class="summary__available">
        <dt>{{ availableLabel }}</dt>
        <dd :class="{ 'summary__negative': available < 0 }">{{ formatEuros(available) }}</dd>
      </div>
      <div class="summary__row">
        <dt><span class="summary__key summary__key--spent" />Gastado</dt>
        <dd>{{ formatEuros(spent) }}</dd>
      </div>
      <div class="summary__row">
        <dt>Total</dt>
        <dd>{{ formatEuros(total) }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.summary {
  display: grid;
  grid-template-columns: 116px 1fr;
  align-items: center;
  gap: 20px;
}

.summary__ring {
  display: grid;
  place-items: center;
}

.summary__ring > * {
  grid-area: 1 / 1;
}

.summary__ring svg {
  width: 100%;
  transform: rotate(-90deg);
}

.summary__track,
.summary__arc {
  fill: none;
  stroke-width: 12;
}

/* What is left of the ring is what is left to spend. */
.summary__track {
  stroke: var(--color-income);
}

.summary__arc {
  stroke: var(--color-error);
}

.summary__percentage {
  display: grid;
  justify-items: center;
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.8125rem;
}

.summary__percentage strong {
  color: var(--color-text);
  font-size: 1.25rem;
}

.summary__figures {
  min-width: 0;
  margin: 0;
}

.summary__figures dt {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.summary__figures dd {
  margin: 0;
}

.summary__available {
  margin-bottom: 8px;
}

.summary__available dd {
  color: var(--color-income);
  font-size: 1.75rem;
  font-stretch: var(--font-stretch-amount);
  font-weight: 650;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.summary__available dd.summary__negative {
  color: var(--color-error);
}

.summary__row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  column-gap: 8px;
}

.summary__key {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 50%;
}

.summary__key--spent {
  background: var(--color-error);
}
</style>
