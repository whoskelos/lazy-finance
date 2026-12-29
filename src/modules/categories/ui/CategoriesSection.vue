<script setup lang="ts">
import { ref } from 'vue'
import ItemList from '@/shared/ui/ItemList.vue'
import { useCategoriesStore } from '../application/categories-store'
import type { Category, CategoryType } from '../domain/category'
import CategoryIcon from './CategoryIcon.vue'
import CategorySheet from './CategorySheet.vue'
import { describeCategoryError } from './describe-category-error'

const { type } = defineProps<{ type: CategoryType }>()

const store = useCategoriesStore()
const isSheetOpen = ref(false)
const editing = ref<Category>()

function open(category?: Category) {
  editing.value = category
  isSheetOpen.value = true
}
</script>

<template>
  <ItemList
    :title="type === 'income' ? 'Categorías de ingreso' : 'Categorías de gasto'"
    :add-label="type === 'income' ? 'Añadir categoría de ingreso' : 'Añadir categoría de gasto'"
    empty-text="No tienes ninguna categoría activa."
    :active="store.activeOf(type)" :archived="store.archivedOf(type)"
    :restore="(id) => store.setArchived(id, false)" :describe-error="describeCategoryError"
    @add="open()" @edit="open"
  >
    <template #default="{ item }">
      <span class="category"><CategoryIcon :category="item" />{{ item.name }}</span>
    </template>
  </ItemList>
  <CategorySheet v-if="isSheetOpen" :category="editing" :type="type" @close="isSheetOpen = false" />
</template>

<style scoped>
.category {
  display: flex;
  align-items: center;
  gap: 12px;
  overflow-wrap: anywhere;
}
</style>
