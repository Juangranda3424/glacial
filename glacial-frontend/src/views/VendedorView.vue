<script setup lang="ts">
import { computed, ref } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Tag from 'primevue/tag';
import KpiCard from '@/components/KpiCard.vue';
import { app, addOrder, pushNotification } from '@/stores/app';
import type { Client, OrderStatus, Product } from '@/types';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

const selectedClient = ref<Client | null>(null);
const draftBuilderItems = ref<Record<string, number>>({});
const showOrders = ref(false);
const sentMsg = ref('');

const urgentClients = computed(() => app.clients.filter((c) => c.status === 'urgente'));
const upcomingClients = computed(() => app.clients.filter((c) => c.status === 'proximo'));
const normalClients = computed(() => app.clients.filter((c) => c.status === 'normal'));
const activeProducts = computed(() => app.products.filter((p) => p.isActive && p.stock > 0));

const builderVisible = computed({
  get: () => selectedClient.value !== null,
  set: (value: boolean) => {
    if (!value) selectedClient.value = null;
  },
});

function openBuilder(client: Client) {
  selectedClient.value = client;
  const initial: Record<string, number> = {};
  client.suggestedProducts.forEach((pid) => {
    const product = app.products.find((p) => p.id === pid);
    if (product && product.stock > 0) initial[pid] = 10;
  });
  draftBuilderItems.value = initial;
}

function adjustQty(pid: string, delta: number) {
  const product = app.products.find((p) => p.id === pid);
  if (!product) return;
  const current = draftBuilderItems.value[pid] ?? 0;
  draftBuilderItems.value = {
    ...draftBuilderItems.value,
    [pid]: Math.max(0, Math.min(product.stock, current + delta)),
  };
}

function qtyFor(product: Product) {
  return draftBuilderItems.value[product.id] ?? 0;
}

function sendDraft() {
  const client = selectedClient.value;
  if (!client) return;

  const items = Object.entries(draftBuilderItems.value)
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
  sentMsg.value = `Borrador enviado a ${client.name}. Recibirá un recordatorio de confirmación.`;
  selectedClient.value = null;
  draftBuilderItems.value = {};
  window.setTimeout(() => (sentMsg.value = ''), 5000);
}

function sendReminder(client: Client) {
  void pushNotification({
    title: 'Recordatorio de recompra',
    message: 'Estimamos que tu stock se agota pronto. Confirma tu pedido sugerido.',
    category: 'recompra',
    priority: client.status === 'urgente' ? 'alta' : 'media',
  });
  sentMsg.value = `Recordatorio preventivo enviado a ${client.name}.`;
  window.setTimeout(() => (sentMsg.value = ''), 4000);
}

function daysToStockOut(client: Client) {
  return Math.ceil(
    (new Date(client.estimatedStockOutDate).getTime() - new Date('2026-11-13').getTime()) /
      (1000 * 60 * 60 * 24),
  );
}

function clientTone(status: Client['status']) {
  if (status === 'urgente') return 'tone-red';
  if (status === 'proximo') return 'tone-amber';
  return 'tone-emerald';
}

function clientSeverity(status: Client['status']): Severity {
  if (status === 'urgente') return 'danger';
  if (status === 'proximo') return 'warn';
  return 'success';
}

function clientLabel(status: Client['status']) {
  if (status === 'urgente') return 'Urgente';
  if (status === 'proximo') return 'Próximo';
  return 'Normal';
}

function clientIcon(status: Client['status']) {
  if (status === 'urgente') return 'pi-exclamation-triangle';
  if (status === 'proximo') return 'pi-clock';
  return 'pi-check';
}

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

<template>
  <div class="stack-6">
    <div v-if="sentMsg" class="success-banner animate-slide-up">
      <i class="pi pi-check-circle"></i>
      <span>{{ sentMsg }}</span>
    </div>

    <div class="page-head-row">
      <div>
        <p class="eyebrow">Panel comercial</p>
        <h2 class="page-title">Sugerencias de Recompra</h2>
      </div>
      <Button class="badge-count" severity="secondary" outlined @click="showOrders = true">
        <i class="pi pi-file"></i>
        <span>Mis Pedidos</span>
        <span v-if="app.orders.length > 0" class="floating-count">{{ app.orders.length }}</span>
      </Button>
    </div>

    <div class="stat-grid">
      <KpiCard
        icon="pi-exclamation-triangle"
        label="Urgentes"
        :value="urgentClients.length"
        tone="red"
      />
      <KpiCard icon="pi-clock" label="Próximos" :value="upcomingClients.length" tone="amber" />
      <KpiCard icon="pi-chart-line" label="Normal" :value="normalClients.length" tone="emerald" />
    </div>

    <section v-if="urgentClients.length > 0" class="client-group">
      <h3 class="group-title danger">
        <i class="pi pi-exclamation-triangle"></i>
        <span>Recompra Urgente</span>
      </h3>
      <div class="stack-3">
        <div v-for="client in urgentClients" :key="client.id" class="card card-hover client-card">
          <div class="client-row">
            <div class="client-main">
              <div class="client-avatar" :class="clientTone(client.status)">
                <i class="pi pi-users"></i>
              </div>
              <div>
                <p class="client-name">{{ client.name }}</p>
                <p class="client-sub">
                  Última compra: {{ client.lastPurchaseDate }} | Frecuencia:
                  {{ client.avgFrequencyDays }} días
                  <span v-if="client.purchaseCount === 1" class="text-ice">
                    (Cliente nuevo - 14 días)
                  </span>
                </p>
              </div>
            </div>

            <div class="client-actions">
              <div class="fea-block">
                <p class="fea-label">FEA</p>
                <p class="fea-value" :class="{ 'text-red': client.status === 'urgente', 'text-amber': client.status === 'proximo' }">
                  {{ client.estimatedStockOutDate }}
                </p>
              </div>

              <Tag :severity="clientSeverity(client.status)">
                <i :class="`pi ${clientIcon(client.status)}`"></i>
                <span>
                  {{ clientLabel(client.status) }}
                  <template v-if="client.status !== 'normal'"> ({{ daysToStockOut(client) }}d)</template>
                </span>
              </Tag>

              <div class="flex gap-1">
                <Button
                  severity="secondary"
                  outlined
                  rounded
                  size="small"
                  title="Enviar recordatorio"
                  aria-label="Enviar recordatorio"
                  @click="sendReminder(client)"
                >
                  <i class="pi pi-bell"></i>
                </Button>
                <Button size="small" @click="openBuilder(client)">
                  <i class="pi pi-shopping-cart"></i>
                  <span>Crear Borrador</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="upcomingClients.length > 0" class="client-group">
      <h3 class="group-title warning">
        <i class="pi pi-clock"></i>
        <span>Próximos a Agotar</span>
      </h3>
      <div class="stack-3">
        <div v-for="client in upcomingClients" :key="client.id" class="card card-hover client-card">
          <div class="client-row">
            <div class="client-main">
              <div class="client-avatar" :class="clientTone(client.status)">
                <i class="pi pi-users"></i>
              </div>
              <div>
                <p class="client-name">{{ client.name }}</p>
                <p class="client-sub">
                  Última compra: {{ client.lastPurchaseDate }} | Frecuencia:
                  {{ client.avgFrequencyDays }} días
                </p>
              </div>
            </div>

            <div class="client-actions">
              <div class="fea-block">
                <p class="fea-label">FEA</p>
                <p class="fea-value" :class="{ 'text-amber': client.status === 'proximo' }">
                  {{ client.estimatedStockOutDate }}
                </p>
              </div>

              <Tag :severity="clientSeverity(client.status)">
                <i :class="`pi ${clientIcon(client.status)}`"></i>
                <span>{{ clientLabel(client.status) }} ({{ daysToStockOut(client) }}d)</span>
              </Tag>

              <div class="flex gap-1">
                <Button
                  severity="secondary"
                  outlined
                  rounded
                  size="small"
                  title="Enviar recordatorio"
                  aria-label="Enviar recordatorio"
                  @click="sendReminder(client)"
                >
                  <i class="pi pi-bell"></i>
                </Button>
                <Button size="small" @click="openBuilder(client)">
                  <i class="pi pi-shopping-cart"></i>
                  <span>Crear Borrador</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="normalClients.length > 0" class="client-group">
      <h3 class="group-title success">
        <i class="pi pi-check"></i>
        <span>Stock Suficiente</span>
      </h3>
      <div class="stack-3">
        <div v-for="client in normalClients" :key="client.id" class="card card-hover client-card">
          <div class="client-row">
            <div class="client-main">
              <div class="client-avatar" :class="clientTone(client.status)">
                <i class="pi pi-users"></i>
              </div>
              <div>
                <p class="client-name">{{ client.name }}</p>
                <p class="client-sub">
                  Última compra: {{ client.lastPurchaseDate }} | Frecuencia:
                  {{ client.avgFrequencyDays }} días
                </p>
              </div>
            </div>

            <div class="client-actions">
              <div class="fea-block">
                <p class="fea-label">FEA</p>
                <p class="fea-value">{{ client.estimatedStockOutDate }}</p>
              </div>

              <Tag :severity="clientSeverity(client.status)">
                <i :class="`pi ${clientIcon(client.status)}`"></i>
                <span>{{ clientLabel(client.status) }}</span>
              </Tag>

              <div class="flex gap-1">
                <Button
                  severity="secondary"
                  outlined
                  rounded
                  size="small"
                  title="Enviar recordatorio"
                  aria-label="Enviar recordatorio"
                  @click="sendReminder(client)"
                >
                  <i class="pi pi-bell"></i>
                </Button>
                <Button size="small" @click="openBuilder(client)">
                  <i class="pi pi-shopping-cart"></i>
                  <span>Crear Borrador</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <Dialog
      v-model:visible="builderVisible"
      modal
      :header="selectedClient ? `Borrador para ${selectedClient.name}` : 'Borrador'"
      :style="{ width: 'min(34rem, 95vw)' }"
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

    <Dialog
      v-model:visible="showOrders"
      modal
      header="Pedidos Enviados"
      :style="{ width: 'min(34rem, 95vw)' }"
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
  </div>
</template>
