<script setup lang="ts">
import { useSessionStore } from '../application/session-store'

const session = useSessionStore()
</script>

<template>
  <button class="link-button" type="button" @click="session.signOut()">Cerrar sesión</button>
</template>
