<script setup lang="ts">
import { useRouter } from 'vue-router'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const router = useRouter()
</script>

<template>
  <div class="page">
    <EmptyState
      icon="alert"
      title="Sidan finns inte"
      hint="Länken pekar på något som inte finns i appen."
    >
      <AppButton variant="primary" @click="router.push({ name: 'dashboard' })">
        Till startsidan
      </AppButton>
    </EmptyState>
  </div>
</template>
