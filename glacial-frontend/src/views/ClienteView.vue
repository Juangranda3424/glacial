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
                    @click="startReminderFlow"
                  >
                    <i class="pi pi-check"></i>
                    <span>Confirmar Pedido</span>
                  </Button>
                </div>
              </div>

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
                <article
                  v-for="product in filteredProducts"
                  :key="product.id"
                  class="card card-hover product-card"
                >
                  <div class="product-media">
                    <img :src="product.image" :alt="product.name" loading="lazy" />
                    <div class="product-flag">
                      <Tag :severity="lowSeverity(product)">
                        <i :class="`pi ${isLow(product) ? 'pi-clock' : 'pi-box'}`"></i>
                        <span v-if="isLow(product)">Bajo stock</span>
                        <span v-else>{{ product.stock }} disp.</span>
                      </Tag>
                    </div>
                    <div class="product-size">
                      <Tag severity="info" :value="product.size" />
                    </div>
                    <div v-if="!product.has3DModel" class="product-photo-flag">
                      <Tag severity="contrast" value="Solo foto" />
                    </div>
                  </div>

                  <div class="product-info">
                    <h3 class="product-name">{{ product.name }}</h3>
                    <p class="product-sub">Sabor: {{ product.flavor }} | {{ product.category }}</p>

                    <div class="product-prices">
                      <div>
                        <p class="price-label">Precio</p>
                        <p class="price-value">${{ product.price.toFixed(2) }}</p>
                      </div>
                      <div class="text-right">
                        <p class="price-label">Stock</p>
                        <p class="stock-value" :class="isLow(product) ? 'text-red' : 'text-emerald'">
                          {{ product.stock }} / min. {{ product.minStock }}
                        </p>
                      </div>
                    </div>

                    <div class="product-action">
                      <Button severity="secondary" outlined @click="selected3D = product">
                        <i class="pi pi-box"></i>
                        <span>{{ product.has3DModel ? 'Ver en 3D / RA' : 'Ver detalle' }}</span>
                      </Button>
                    </div>
                  </div>
                </article>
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
                <article
                  v-for="order in myPendingOrders"
                  :key="order.id"
                  class="card order-panel"
                >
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
                              (app.products.find((p) => p.id === item.productId)?.stock ?? 0) <
                              item.quantity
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
                      <Button class="w-full" @click="openConfirm(order)">
                        <i class="pi pi-check"></i>
                        <span>Confirmar Pedido</span>
                      </Button>
                    </div>
                  </div>
                </article>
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
                <article
                  v-for="order in myConfirmedOrders"
                  :key="order.id"
                  class="card order-box"
                >
                  <div class="order-head">
                    <div class="flex items-center gap-2">
                      <p class="order-id">Pedido #{{ order.id.slice(-4) }}</p>
                      <Tag :severity="orderSeverity(order.status)">
                        <i
                          :class="`pi ${order.status === 'confirmado' ? 'pi-check' : 'pi-truck'}`"
                        ></i>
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
import Tag from 'primevue/tag';
import Viewer3DModal from '@/components/Viewer3DModal.vue';
import { app, confirmOrder, updateOrderItems } from '@/stores/app';
import type { OrderDraft, Product } from '@/types';

type ClienteTab = 'catalogo' | 'recordatorios' | 'historial';
type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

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

function isLow(product: Product) {
  return product.stock <= product.reorderPoint;
}

function lowSeverity(product: Product): Severity {
  return isLow(product) ? 'danger' : 'success';
}

function orderSeverity(status: OrderDraft['status']): Severity {
  if (status === 'confirmado') return 'success';
  if (status === 'despachado') return 'info';
  return 'secondary';
}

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

function executeConfirm() {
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
  const result = confirmOrder(order.id);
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
</script>
