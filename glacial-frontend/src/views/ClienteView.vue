<template>
  <div class="stack-6">
    <div class="tab-shell">
      <Tabs v-model:value="activeTab">
        <TabList>
          <Tab value="catalogo">
            <i class="pi pi-box"></i>
            <span>Catálogo 3D / RA</span>
          </Tab>
          <Tab value="recordatorios">
            <i class="pi pi-bell"></i>
            <span>Recordatorios</span>
            <span v-if="myPendingOrders.length > 0" class="tab-count">
              {{ myPendingOrders.length }}
            </span>
          </Tab>
          <Tab value="historial">
            <i class="pi pi-history"></i>
            <span>Historial</span>
          </Tab>
        </TabList>

        <TabPanels>
          <TabPanel value="catalogo">
            <div class="stack-6">
              <ReminderBanner @confirm="startReminderFlow" />

              <div class="search-row">
                <IconField>
                  <InputIcon class="pi pi-search" />
                  <InputText
                    v-model="search"
                    placeholder="Buscar helados por nombre o sabor..."
                    class="w-full"
                  />
                </IconField>
              </div>

              <div class="product-grid">
                <ProductCard
                  v-for="product in filteredProducts"
                  :key="product.id"
                  :product="product"
                  @select="selected3D = product"
                />
              </div>

              <div v-if="filteredProducts.length === 0" class="card empty-state">
                <i class="pi pi-search"></i>
                <p>No se encontraron productos con "{{ search }}".</p>
              </div>
            </div>
          </TabPanel>

          <TabPanel value="recordatorios">
            <div class="stack-6">
              <div>
                <p class="eyebrow">Bandeja de confirmación</p>
                <h2 class="page-title">Borradores Pendientes</h2>
                <p class="page-subtitle">
                  Confirma o ajusta tus pedidos sugeridos. Al confirmar, el pedido pasa al
                  equipo de despacho.
                </p>
              </div>

              <div v-if="confirmSuccess" class="success-banner animate-slide-up">
                <i class="pi pi-check-circle"></i>
                <span>{{ confirmSuccess }}</span>
              </div>

              <div v-if="myPendingOrders.length === 0" class="card empty-state">
                <i class="pi pi-bell"></i>
                <p>No tienes borradores pendientes.</p>
                <small>Los recordatorios de recompra aparecerán aquí.</small>
              </div>

              <div v-else class="stack-4">
                <PendingOrderCard
                  v-for="order in myPendingOrders"
                  :key="order.id"
                  :order="order"
                  @confirm="openConfirm(order)"
                />
              </div>
            </div>
          </TabPanel>

          <TabPanel value="historial">
            <div class="stack-6">
              <div>
                <p class="eyebrow">Mis pedidos</p>
                <h2 class="page-title">Historial de Pedidos</h2>
              </div>

              <div v-if="myConfirmedOrders.length === 0" class="card empty-state">
                <i class="pi pi-history"></i>
                <p>No tienes pedidos confirmados aún.</p>
              </div>

              <div v-else class="stack-3">
                <HistoryOrderCard
                  v-for="order in myConfirmedOrders"
                  :key="order.id"
                  :order="order"
                />
              </div>
            </div>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>

    <Viewer3DModal v-if="selected3D" :product="selected3D" @close="selected3D = null" />

    <Dialog
      v-model:visible="confirmVisible"
      modal
      header="Confirmar Pedido"
      :style="{ width: 'min(28rem, 95vw)' }"
    >
      <p class="page-subtitle" style="margin-top: 0; margin-bottom: 0.75rem">
        Ajusta cantidades y confirma. El pedido pasa al equipo de despacho.
      </p>

      <Message v-if="confirmError" severity="error" :closable="false">
        {{ confirmError }}
      </Message>

      <div v-if="confirmingOrder" class="stack-2 mt-3">
        <div
          v-for="item in confirmingOrder.items"
          :key="item.productId"
          class="item-row"
        >
          <img
            v-if="app.products.find((p) => p.id === item.productId)"
            :src="app.products.find((p) => p.id === item.productId)?.image"
            :alt="item.productName"
            class="item-thumb"
          />
          <div class="item-info">
            <p class="item-name truncate">{{ item.productName }}</p>
            <p class="item-sub">
              Stock: {{ app.products.find((p) => p.id === item.productId)?.stock ?? 0 }} | ${{
                item.price.toFixed(2)
              }}
            </p>
          </div>
          <div class="qty-inline">
            <Button
              severity="secondary"
              outlined
              rounded
              size="small"
              aria-label="Quitar una unidad"
              @click="adjustConfirmQty(item.productId, -1)"
            >
              <i class="pi pi-minus"></i>
            </Button>
            <span class="table-strong" style="min-width: 2rem; text-align: center">
              {{ qtyForItem(item.productId, item.quantity) }}
            </span>
            <Button
              severity="secondary"
              outlined
              rounded
              size="small"
              aria-label="Agregar una unidad"
              @click="adjustConfirmQty(item.productId, 1)"
            >
              <i class="pi pi-plus"></i>
            </Button>
          </div>
        </div>

        <div class="total-row">
          <span class="total-label">Total</span>
          <span class="total-value">${{ confirmTotal.toFixed(2) }}</span>
        </div>
      </div>

      <template #footer>
        <Button severity="secondary" outlined @click="confirmingOrder = null">
          <span>Cancelar</span>
        </Button>
        <Button severity="success" @click="executeConfirm">
          <i class="pi pi-check"></i>
          <span>Confirmar</span>
        </Button>
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import IconField from 'primevue/iconfield';
import InputIcon from 'primevue/inputicon';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Tabs from 'primevue/tabs';
import TabList from 'primevue/tablist';
import Tab from 'primevue/tab';
import TabPanels from 'primevue/tabpanels';
import TabPanel from 'primevue/tabpanel';
import Viewer3DModal from '@/components/Viewer3DModal.vue';
import ReminderBanner from '@/components/cards/ReminderBanner.vue';
import ProductCard from '@/components/cards/ProductCard.vue';
import PendingOrderCard from '@/components/cards/PendingOrderCard.vue';
import HistoryOrderCard from '@/components/cards/HistoryOrderCard.vue';
import { app, confirmOrder, updateOrderItems } from '@/stores/app';
import type { OrderDraft, Product } from '@/types';

type ClienteTab = 'catalogo' | 'recordatorios' | 'historial';

const activeTab = ref<ClienteTab>('catalogo');
const search = ref('');
const selected3D = ref<Product | null>(null);
const confirmingOrder = ref<OrderDraft | null>(null);
const adjustQty = ref<Record<string, number>>({});
const confirmError = ref('');
const confirmSuccess = ref('');

const activeProducts = computed(() => app.products.filter((p) => p.isActive));
const filteredProducts = computed(() => {
  const term = search.value.toLowerCase();
  return activeProducts.value.filter(
    (p) => p.name.toLowerCase().includes(term) || p.flavor.toLowerCase().includes(term),
  );
});

const myPendingOrders = computed(() => app.orders.filter((o) => o.status === 'pendiente'));
const myConfirmedOrders = computed(() =>
  app.orders.filter((o) => o.status === 'confirmado' || o.status === 'despachado'),
);

const confirmVisible = computed({
  get: () => confirmingOrder.value !== null,
  set: (value: boolean) => {
    if (!value) confirmingOrder.value = null;
  },
});

const confirmTotal = computed(() => {
  const order = confirmingOrder.value;
  if (!order) return 0;
  return order.items.reduce(
    (sum, item) => sum + (adjustQty.value[item.productId] ?? item.quantity) * item.price,
    0,
  );
});

function openConfirm(order: OrderDraft) {
  const initial: Record<string, number> = {};
  order.items.forEach((item) => {
    initial[item.productId] = item.quantity;
  });
  adjustQty.value = initial;
  confirmingOrder.value = order;
  confirmError.value = '';
}

function adjustConfirmQty(pid: string, delta: number) {
  const product = app.products.find((p) => p.id === pid);
  if (!product) return;
  const current = adjustQty.value[pid] ?? 0;
  adjustQty.value = {
    ...adjustQty.value,
    [pid]: Math.max(0, Math.min(product.stock, current + delta)),
  };
}

function qtyForItem(productId: string, fallback: number) {
  return adjustQty.value[productId] ?? fallback;
}

async function executeConfirm() {
  const order = confirmingOrder.value;
  if (!order) return;
  confirmError.value = '';

  const items = order.items
    .map((item) => ({
      ...item,
      quantity: adjustQty.value[item.productId] ?? item.quantity,
    }))
    .filter((item) => item.quantity > 0);

  if (items.length === 0) {
    confirmError.value = 'Selecciona al menos una unidad para confirmar el pedido.';
    return;
  }

  updateOrderItems(order.id, items);
  const result = await confirmOrder(order.id);
  if (!result.success) {
    confirmError.value = result.error || 'No se pudo confirmar el pedido.';
    return;
  }

  confirmSuccess.value = `Pedido #${order.id.slice(-4)} confirmado. El equipo lo revisará para su despacho.`;
  confirmingOrder.value = null;
  window.setTimeout(() => (confirmSuccess.value = ''), 5000);
}

function startReminderFlow() {
  activeTab.value = 'recordatorios';
}

defineExpose({ confirmVisible, confirmTotal, executeConfirm, adjustConfirmQty, qtyForItem, confirmingOrder, adjustQty });
</script>

<style scoped>
.search-row {
  max-width: 28rem;
}

.product-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.25rem;
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (min-width: 640px) {
  .product-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .product-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  .product-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
