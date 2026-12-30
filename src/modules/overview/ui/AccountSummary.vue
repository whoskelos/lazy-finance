<script setup lang="ts">
import { computed, useId } from 'vue'
import { formatEuros, type Cents } from '@/shared/money/money'

/** One category's part of what was spent. No color means payments still to confirm. */
export interface RingSlice {
  key: string
  amount: Cents
  color: string | null
}

const { spent, available, total, share, availableLabel, slices } = defineProps<{
  slices: RingSlice[]
  availableLabel: string
  spent: Cents
  available: Cents
  total: Cents
  share: number
}>()

const percentage = computed(() => Math.round(share * 100))

const stripes = useId()

const segments = computed(() => {
  // Not `spent`: a refunded category can make the parts add up to more than it.
  const parts = slices.reduce((sum, { amount }) => sum + amount, 0)
  let start = 0
  return slices.map(({ key, amount, color }) => {
    const length = parts ? amount / parts * share * 100 : 0
    const segment = {
      key,
      length,
      stroke: color ?? `url(#${stripes})`,
      // A hairline gap keeps neighbours of the same color apart.
      dash: `${slices.length > 1 ? Math.max(length - 0.6, 0.4) : length} 100`,
      offset: -start,
    }
    start += length
    return segment
  })
})
</script>

<template>
  <section class="summary" aria-label="Resumen de la cuenta">
    <div class="summary__ring">
      <!-- The path length is 100, so the dash is the percentage itself. -->
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <pattern :id="stripes" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect class="summary__stripe" width="2" height="4" />
          </pattern>
        </defs>
        <circle class="summary__track" cx="50" cy="50" r="42" />
        <circle
          v-for="segment in segments" :key="segment.key" class="summary__slice"
          cx="50" cy="50" r="42" pathLength="100" :stroke="segment.stroke"
          :stroke-dasharray="segment.dash" :stroke-dashoffset="segment.offset"
          :data-percentage="Math.round(segment.length)"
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
        <dt>Gastado</dt>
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
.summary__slice {
  fill: none;
  stroke-width: 12;
}

/* What is left of the ring is what is left to spend. */
.summary__track {
  stroke: var(--color-border);
}

.summary__stripe {
  fill: var(--color-accent);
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
  align-items: baseline;
  justify-content: space-between;
  column-gap: 8px;
}
</style>
