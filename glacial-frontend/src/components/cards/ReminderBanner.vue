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
</script>
