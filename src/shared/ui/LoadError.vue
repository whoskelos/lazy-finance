<script setup lang="ts">
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div role="alert">
    <p class="load-error__text">No se pudieron cargar los datos. Comprueba tu conexión.</p>
    <button class="link-button" type="button" @click="emit('retry')">Reintentar</button>
  </div>
</template>

<style scoped>
.load-error__text {
  margin: 0;
}
</style>
