<script setup lang="ts">
defineProps<{
  copyrighttext: string;
}>();
</script>

<template>
  <footer>
    <p>{{ copyrighttext }}</p>
  </footer>
</template>
