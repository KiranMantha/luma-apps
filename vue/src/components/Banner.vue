<script setup lang="ts">
import Link from './Link.vue';

type PriceTable = {
  headers: { id: string; label: string }[];
  rows: Record<string, string>[];
  caption?: string;
  footnote?: string;
};

defineProps<{
  id?: string;
  pricetable?: PriceTable;
  disclaimer?: string;
  link?: { label: string; url?: string };
}>();
</script>

<template>
  <section class="banner">
    <table v-if="pricetable">
      <caption v-if="pricetable.caption">{{ pricetable.caption }}</caption>
      <thead>
        <tr>
          <th v-for="header in pricetable.headers" :key="header.id">{{ header.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in pricetable.rows" :key="i">
          <td v-for="header in pricetable.headers" :key="header.id">{{ row[header.id] }}</td>
        </tr>
      </tbody>
      <tfoot v-if="pricetable.footnote">
        <tr>
          <td :colspan="pricetable.headers.length">{{ pricetable.footnote }}</td>
        </tr>
      </tfoot>
    </table>

    <div v-if="disclaimer" v-html="disclaimer" />

    <Link v-if="link" :label="link.label" :url="link.url" />
  </section>
</template>
