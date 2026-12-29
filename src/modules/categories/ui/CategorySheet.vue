<script setup lang="ts">
import { ref } from 'vue'
import BottomSheet from '@/shared/ui/BottomSheet.vue'
import { useSubmission } from '@/shared/vue/use-submission'
import { useToast } from '@/shared/vue/use-toast'
import { useCategoriesStore } from '../application/categories-store'
import type { Category, CategoryType } from '../domain/category'
import { CATEGORY_COLORS, CATEGORY_ICONS, DEFAULT_COLOR, DEFAULT_ICON } from './category-appearance'
import { describeCategoryError } from './describe-category-error'

const { category, type } = defineProps<{ category?: Category, type: CategoryType }>()
const emit = defineEmits<{ close: [] }>()

const { showToast } = useToast()
const store = useCategoriesStore()
const { errorMessage, isSubmitting, submit } = useSubmission(describeCategoryError)

const name = ref(category?.name ?? '')
const icon = ref(category?.icon ?? DEFAULT_ICON)
const color = ref(category?.color ?? DEFAULT_COLOR)

function save() {
  if (!name.value.trim()) {
    errorMessage.value = 'Escribe un nombre para la categoría.'
    return
  }

  const draft = { name: name.value.trim(), type, icon: icon.value, color: color.value }
  return submit(async () => {
    await (category ? store.update(category.id, draft) : store.create(draft))
    showToast(category ? 'Categoría actualizada' : 'Categoría creada')
    emit('close')
  })
}

const archive = (id: string) => submit(async () => {
  await store.setArchived(id, true)
  showToast('Categoría archivada')
  emit('close')
})
</script>

<template>
  <BottomSheet
    :title="category ? 'Editar categoría' : type === 'income' ? 'Nueva categoría de ingreso' : 'Nueva categoría de gasto'"
    @close="emit('close')"
  >
    <form class="form" novalidate @submit.prevent="save">
      <label class="field">
        Nombre
        <input v-model="name" class="field__control" name="name" autocomplete="off" maxlength="40" autofocus>
      </label>
      <fieldset class="field">
        <legend>Icono</legend>
        <div class="options">
          <label v-for="(option, key) in CATEGORY_ICONS" :key="key" class="chip">
            <input v-model="icon" type="radio" name="icon" :value="key" :aria-label="option.label">
            <span class="chip__label option"><component :is="option.component" :size="22" aria-hidden="true" /></span>
          </label>
        </div>
      </fieldset>
      <fieldset class="field">
        <legend>Color</legend>
        <div class="options">
          <label v-for="(label, value) in CATEGORY_COLORS" :key="value" class="chip">
            <input v-model="color" type="radio" name="color" :value="value" :aria-label="label">
            <span class="chip__label option"><span class="swatch" :style="{ background: value }" /></span>
          </label>
        </div>
      </fieldset>
      <p v-if="errorMessage" class="form__error" role="alert">{{ errorMessage }}</p>
      <button class="primary-button" :disabled="isSubmitting">Guardar categoría</button>
      <button
        v-if="category" class="link-button" type="button" :disabled="isSubmitting"
        @click="archive(category.id)"
      >Archivar categoría</button>
    </form>
  </BottomSheet>
</template>

<style scoped>
.options {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(44px, 1fr));
  gap: 8px;
}

.option {
  padding: 0;
  border-radius: 12px;
}

.swatch {
  width: 24px;
  height: 24px;
  border-radius: 50%;
}
</style>
