<script setup lang="ts">
defineProps<{
  icon: string;
  label: string;
  value: string | number;
  sublabel?: string;
  tone: 'ice' | 'red' | 'amber' | 'emerald' | 'frost';
}>();
</script>

<template>
  <div class="card card-hover kpi-card">
    <div class="kpi-row">
      <div>
        <p class="kpi-label">{{ label }}</p>
        <p class="kpi-value">{{ value }}</p>
        <p v-if="sublabel" class="kpi-sub">{{ sublabel }}</p>
      </div>
      <div class="kpi-icon" :class="`tone-${tone}`">
        <i :class="`pi ${icon}`"></i>
      </div>
    </div>
  </div>
</template>
