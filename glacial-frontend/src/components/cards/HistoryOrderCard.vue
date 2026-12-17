<template>
  <article class="card order-box">
    <div class="order-head">
      <div class="flex items-center gap-2">
        <p class="order-id">Pedido #{{ order.id.slice(-4) }}</p>
        <Tag :severity="orderSeverity(order.status)">
          <i :class="`pi ${order.status === 'confirmado' ? 'pi-check' : 'pi-truck'}`"></i>
          <span>
            {{
              order.status === 'confirmado'
                ? 'Confirmado'
                : order.status === 'despachado'
                  ? 'Despachado'
                  : order.status
            }}
          </span>
        </Tag>
      </div>
      <span class="notif-time">
        {{ order.createdAt }}
        <template v-if="order.dispatchDate"> | Despachado: {{ order.dispatchDate }}</template>
      </span>
    </div>

    <div class="stack-1">
      <div v-for="item in order.items" :key="item.productId" class="order-line">
        <span>{{ item.productName }}</span>
        <span>
          {{ item.quantity }} x ${{ item.price.toFixed(2) }} = ${{
            (item.quantity * item.price).toFixed(2)
          }}
        </span>
      </div>
    </div>

    <div class="order-foot">
      <span>Solicitado por {{ order.createdBy }}</span>
      <span class="order-total">${{ order.total.toFixed(2) }}</span>
    </div>
  </article>
</template>

<script setup lang="ts">
import Tag from 'primevue/tag';
import type { OrderDraft } from '@/types';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

defineProps<{
  order: OrderDraft;
}>();

function orderSeverity(status: OrderDraft['status']): Severity {
  if (status === 'confirmado') return 'success';
  if (status === 'despachado') return 'info';
  return 'secondary';
}
</script>
