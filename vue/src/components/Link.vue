<script setup lang="ts">
defineProps<{
  label: string;
  url?: string;
}>();
</script>

<template>
  <a v-if="url" :href="url">{{ label }}</a>
  <span v-else>{{ label }}</span>
</template>
