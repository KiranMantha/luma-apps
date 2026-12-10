<script setup lang="ts">
import './Header.css';

defineProps<{
  brandname: string;
  menu?: Array<{ linkname: string; linkurl: string }>;
}>();
</script>

<template>
  <header>
    <p class="brandName">{{ brandname }}</p>
    <nav>
      <ul>
        <li v-for="item in menu ?? []" :key="item.linkurl">
          <a :href="item.linkurl">{{ item.linkname }}</a>
        </li>
      </ul>
    </nav>
  </header>
</template>
