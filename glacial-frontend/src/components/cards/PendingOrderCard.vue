<template>
  <article class="card order-panel">
    <div class="order-panel-head">
      <i class="pi pi-bell"></i>
      <p class="order-panel-title">Pedido sugerido #{{ order.id.slice(-4) }}</p>
      <Tag severity="warn" style="margin-left: auto">
        <i class="pi pi-clock"></i>
        <span>Pendiente confirmación</span>
      </Tag>
    </div>

    <div class="order-panel-body">
      <p class="order-meta">Creado: {{ order.createdAt }} | Por: {{ order.createdBy }}</p>

      <div class="stack-2" style="margin-bottom: 1rem">
        <div v-for="item in order.items" :key="item.productId" class="item-row">
          <img
            v-if="app.products.find((p) => p.id === item.productId)"
            :src="app.products.find((p) => p.id === item.productId)?.image"
            :alt="item.productName"
            class="item-thumb"
          />
          <div class="item-info">
            <p class="item-name">{{ item.productName }}</p>
            <p class="item-sub">
              ${{ item.price.toFixed(2) }} c/u | Stock:
              {{ app.products.find((p) => p.id === item.productId)?.stock ?? '?' }}
            </p>
            <p
              v-if="
                (app.products.find((p) => p.id === item.productId)?.stock ?? 0) < item.quantity
              "
              class="item-sub text-red"
            >
              Stock insuficiente
            </p>
          </div>
          <span class="table-strong">{{ item.quantity }} u.</span>
          <span class="order-total">${{ (item.quantity * item.price).toFixed(2) }}</span>
        </div>
      </div>

      <div class="total-row">
        <span class="total-label">Total</span>
        <span class="total-value">${{ order.total.toFixed(2) }}</span>
      </div>

      <div class="mt-4">
        <Button class="w-full" @click="emit('confirm')">
          <i class="pi pi-check"></i>
          <span>Confirmar Pedido</span>
        </Button>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import Button from 'primevue/button';
import Tag from 'primevue/tag';
import { app } from '@/stores/app';
import type { OrderDraft } from '@/types';

defineProps<{
  order: OrderDraft;
}>();

const emit = defineEmits<{
  confirm: [];
}>();
</script>
