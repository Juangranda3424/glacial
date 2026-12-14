<template>
  <Dialog
    :visible="visible"
    modal
    header="Pedidos Enviados"
    :style="{ width: 'min(34rem, 95vw)' }"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="dialog-scroll stack-3">
      <div v-for="order in app.orders" :key="order.id" class="order-box">
        <div class="order-head">
          <p class="order-id">Pedido #{{ order.id.slice(-4) }}</p>
          <Tag :severity="orderSeverity(order.status)">
            <i :class="`pi ${orderIcon(order.status)}`"></i>
            <span>{{ orderLabel(order.status) }}</span>
          </Tag>
        </div>

        <p v-if="order.clientName" class="order-client">Cliente: {{ order.clientName }}</p>

        <div class="stack-1">
          <div v-for="item in order.items" :key="item.productId" class="order-line">
            <span>{{ item.productName }}</span>
            <span>{{ item.quantity }} x ${{ item.price.toFixed(2) }}</span>
          </div>
        </div>

        <div class="order-foot">
          <span>{{ order.createdAt }} - {{ order.createdBy }}</span>
          <span class="order-total">${{ order.total.toFixed(2) }}</span>
        </div>
      </div>

      <div v-if="app.orders.length === 0" class="empty-state">
        <i class="pi pi-inbox"></i>
        <p>No hay pedidos.</p>
      </div>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import Dialog from 'primevue/dialog';
import Tag from 'primevue/tag';
import { app } from '@/stores/app';
import type { OrderStatus } from '@/types';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  'update:visible': [value: boolean];
}>();

function orderSeverity(status: OrderStatus): Severity {
  if (status === 'pendiente') return 'warn';
  if (status === 'confirmado') return 'success';
  if (status === 'despachado' || status === 'en_transito') return 'info';
  if (status === 'rechazado') return 'danger';
  if (status === 'aprobado') return 'success';
  return 'secondary';
}

function orderIcon(status: OrderStatus) {
  if (status === 'pendiente' || status === 'borrador') return 'pi-clock';
  if (status === 'confirmado' || status === 'aprobado') return 'pi-check';
  if (status === 'despachado' || status === 'en_transito') return 'pi-truck';
  if (status === 'rechazado') return 'pi-times';
  return 'pi-file';
}

function orderLabel(status: OrderStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
}
</script>
