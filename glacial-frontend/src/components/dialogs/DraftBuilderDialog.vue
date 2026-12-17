<template>
  <Dialog
    :visible="visible"
    modal
    :header="client ? `Borrador para ${client.name}` : 'Borrador'"
    :style="{ width: 'min(34rem, 95vw)' }"
    @update:visible="emit('update:visible', $event)"
  >
    <p class="page-subtitle" style="margin-top: 0; margin-bottom: 0.75rem">
      Selecciona cantidades - solo productos activos con stock
    </p>

    <div class="dialog-scroll stack-2">
      <div v-for="product in activeProducts" :key="product.id" class="item-row">
        <img :src="product.image" :alt="product.name" class="item-thumb" />
        <div class="item-info">
          <p class="item-name truncate">{{ product.name }}</p>
          <p class="item-sub">Stock: {{ product.stock }} | ${{ product.price.toFixed(2) }}</p>
        </div>
        <div class="qty-inline">
          <Button
            severity="secondary"
            outlined
            rounded
            size="small"
            aria-label="Quitar una unidad"
            @click="adjustQty(product.id, -1)"
          >
            <i class="pi pi-minus"></i>
          </Button>
          <span class="table-strong" style="min-width: 2rem; text-align: center">
            {{ qtyFor(product) }}
          </span>
          <Button
            severity="secondary"
            outlined
            rounded
            size="small"
            aria-label="Agregar una unidad"
            @click="adjustQty(product.id, 1)"
          >
            <i class="pi pi-plus"></i>
          </Button>
        </div>
      </div>
    </div>

    <template #footer>
      <Button class="w-full" @click="sendDraft">
        <i class="pi pi-send"></i>
        <span>Enviar borrador al cliente</span>
      </Button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import { addOrder, app } from '@/stores/app';
import type { Client, Product } from '@/types';

const props = defineProps<{
  visible: boolean;
  client: Client | null;
}>();

const emit = defineEmits<{
  'update:visible': [value: boolean];
  sent: [clientName: string];
}>();

const draftItems = ref<Record<string, number>>({});

const activeProducts = computed(() => app.products.filter((p) => p.isActive && p.stock > 0));

watch(
  () => props.client,
  (client) => {
    const initial: Record<string, number> = {};
    client?.suggestedProducts.forEach((pid) => {
      const product = app.products.find((p) => p.id === pid);
      if (product && product.stock > 0) initial[pid] = 10;
    });
    draftItems.value = initial;
  },
  { immediate: true },
);

function adjustQty(pid: string, delta: number) {
  const product = app.products.find((p) => p.id === pid);
  if (!product) return;
  const current = draftItems.value[pid] ?? 0;
  draftItems.value = {
    ...draftItems.value,
    [pid]: Math.max(0, Math.min(product.stock, current + delta)),
  };
}

function qtyFor(product: Product) {
  return draftItems.value[product.id] ?? 0;
}

function sendDraft() {
  const client = props.client;
  if (!client) return;

  const items = Object.entries(draftItems.value)
    .filter(([, qty]) => qty > 0)
    .map(([pid, qty]) => {
      const product = app.products.find((pr) => pr.id === pid);
      return {
        productId: pid,
        productName: product?.name ?? '',
        quantity: qty,
        price: product?.price ?? 0,
      };
    });

  if (items.length === 0) return;

  addOrder(items, client.id, client.name);
  emit('sent', client.name);
  emit('update:visible', false);
}
</script>
