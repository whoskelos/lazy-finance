<script setup lang="ts">
import { computed } from 'vue'
import type { Category } from '../domain/category'
import { CATEGORY_ICONS, DEFAULT_COLOR, DEFAULT_ICON } from './category-appearance'

const { category } = defineProps<{ category?: Pick<Category, 'icon' | 'color'> }>()

const icon = computed(() => CATEGORY_ICONS[category?.icon ?? DEFAULT_ICON] ?? CATEGORY_ICONS[DEFAULT_ICON])
</script>

<template>
  <component
    :is="icon.component" :size="22" :stroke-width="1.8" aria-hidden="true"
    :style="{ color: category?.color ?? DEFAULT_COLOR }"
  />
</template>
