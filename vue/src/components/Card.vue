<script setup lang="ts">
import './Card.css';

defineProps<{
  image?: { url: string };
  title: string;
  description: string;
}>();
</script>

<template>
  <div class="card">
    <img v-if="image" :src="image.url" alt="Card image" class="card-image" />
    <div class="card-body">
      <h3 class="card-title">{{ title }}</h3>
      <p class="card-description">{{ description }}</p>
    </div>
  </div>
</template>
