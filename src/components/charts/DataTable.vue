<script setup lang="ts">
/** Tabellvy för ett diagram – samma värden utan att behöva hovra. */

import type { Column } from './types'

defineProps<{
  columns: Column[]
  rows: Array<Record<string, string>>
  caption?: string
}>()
</script>

<template>
  <table class="dt">
    <caption v-if="caption" class="sr-only">{{ caption }}</caption>
    <thead>
      <tr>
        <th
          v-for="c in columns"
          :key="c.key"
          scope="col"
          :class="{ 'dt--num': c.numeric }"
        >
          {{ c.header }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, i) in rows" :key="i">
        <td v-for="c in columns" :key="c.key" :class="{ 'dt--num': c.numeric }">
          {{ row[c.key] ?? '–' }}
        </td>
      </tr>
      <tr v-if="!rows.length">
        <td :colspan="columns.length" class="dt__empty">Inga värden.</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped lang="scss">
.dt {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;
}

th,
td {
  padding: 7px 10px;
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid var(--border);
}

th {
  position: sticky;
  top: 0;
  z-index: 1;
  font-weight: 600;
  color: var(--text-muted);
  background: var(--surface);
}

tbody tr:last-child td {
  border-bottom: 0;
}

/* Kolumner med siffror måste linjera vertikalt. */
.dt--num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.dt__empty {
  color: var(--text-faint);
  text-align: center;
}
</style>
