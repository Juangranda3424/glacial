<template>
  <div v-if="reminderClient" class="card reminder-banner">
    <div class="reminder-inner">
      <div class="reminder-icon">
        <i class="pi pi-bell"></i>
      </div>
      <div class="reminder-body">
        <p class="reminder-title">
          Hola{{ app.profile?.full_name ? `, ${app.profile.full_name.split(' ')[0]}` : '' }}!
          Estimamos que tu stock se agota en {{ daysToStockOut }} días.
        </p>
        <p class="reminder-text">
          Confirma tu pedido sugerido para asegurar tu abastecimiento de
          {{ reminderProductNames }}.
        </p>
      </div>
      <Button
        v-if="myPendingOrders.length > 0"
        size="small"
        style="white-space: nowrap"
        @click="emit('confirm')"
      >
        <i class="pi pi-check"></i>
        <span>Confirmar Pedido</span>
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Button from 'primevue/button';
import { app } from '@/stores/app';

const emit = defineEmits<{
  confirm: [];
}>();

const myPendingOrders = computed(() => app.orders.filter((o) => o.status === 'pendiente'));
const reminderClient = computed(() => app.clients.find((c) => c.status === 'urgente'));

const daysToStockOut = computed(() => {
  if (!reminderClient.value) return 0;
  return Math.ceil(
    (new Date(reminderClient.value.estimatedStockOutDate).getTime() -
      new Date('2026-11-13').getTime()) /
      (1000 * 60 * 60 * 24),
  );
});

const reminderProductNames = computed(() => {
  if (!reminderClient.value) return '';
  return reminderClient.value.suggestedProducts
    .map((pid) => app.products.find((p) => p.id === pid)?.name)
    .filter(Boolean)
    .join(', ');
});

defineExpose({ daysToStockOut, reminderProductNames }); 
</script>

<style scoped>
.reminder-banner {
  overflow: hidden;
  border-left: 4px solid var(--amber-500);
  background: linear-gradient(90deg, var(--amber-50), var(--cream-50));
}

.reminder-inner {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem 1.25rem;
  flex-wrap: wrap;
}

.reminder-icon {
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  flex-shrink: 0;
  place-items: center;
  border-radius: var(--radius-md);
  background: var(--amber-100);
  color: var(--amber-600);
  font-size: 1.1rem;
}

.reminder-body {
  min-width: 0;
  flex: 1;
}

.reminder-title {
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--frost-800);
}

.reminder-text {
  margin-top: 0.2rem;
  font-size: 0.75rem;
  color: var(--frost-500);
}
</style>
