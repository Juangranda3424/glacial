<template>
  <div class="stack-6">
    <div>
      <p class="eyebrow">Panel estratégico</p>
      <h2 class="page-title">Gerencia de Operaciones</h2>
    </div>

    <div class="tab-shell">
      <Tabs v-model:value="activeTab">
        <TabList>
          <Tab value="dashboard">
            <i class="pi pi-chart-bar"></i>
            <span>Dashboard Estratégico</span>
          </Tab>
          <Tab value="aprobaciones">
            <i class="pi pi-check"></i>
            <span>Aprobaciones</span>
            <span
              v-if="pendingOrders.length + pendingReplenishments.length > 0"
              class="tab-count"
            >
              {{ pendingOrders.length + pendingReplenishments.length }}
            </span>
          </Tab>
          <Tab value="usuarios">
            <i class="pi pi-users"></i>
            <span>Gestión de Usuarios</span>
          </Tab>
          <Tab value="auditoria">
            <i class="pi pi-lock"></i>
            <span>Auditoría</span>
          </Tab>
          <Tab value="config">
            <i class="pi pi-sliders-h"></i>
            <span>Configuración</span>
          </Tab>
        </TabList>

        <TabPanels>
          <TabPanel value="dashboard">
            <div class="stack-6">
              <div class="kpi-grid">
                <div class="card kpi-card">
                  <div class="kpi-row">
                    <div>
                      <p class="kpi-label">Efectividad Preventiva</p>
                      <p
                        class="kpi-value"
                        :class="
                          effectiveness >= app.config.preventiveEffectivenessTarget
                            ? 'text-emerald'
                            : 'text-amber'
                        "
                      >
                        {{ effectiveness }}%
                      </p>
                      <p class="kpi-sub">Meta: {{ app.config.preventiveEffectivenessTarget }}%</p>
                    </div>
                    <div class="kpi-icon tone-emerald">
                      <i class="pi pi-chart-line"></i>
                    </div>
                  </div>
                </div>

                <div class="card kpi-card">
                  <div class="kpi-row">
                    <div>
                      <p class="kpi-label">Roturas de Stock</p>
                      <p class="kpi-value" :class="stockBreaks === 0 ? 'text-emerald' : 'text-red'">
                        {{ stockBreaks }}
                      </p>
                      <p class="kpi-sub">Meta: {{ app.config.stockBreakTarget }}</p>
                    </div>
                    <div class="kpi-icon tone-red">
                      <i class="pi pi-exclamation-triangle"></i>
                    </div>
                  </div>
                </div>

                <div class="card kpi-card">
                  <div class="kpi-row">
                    <div>
                      <p class="kpi-label">Ventas del Periodo</p>
                      <p class="kpi-value">${{ (periodSales / 1000).toFixed(1) }}K</p>
                      <p class="kpi-sub">{{ totalSold }} unidades vendidas</p>
                    </div>
                    <div class="kpi-icon tone-ice">
                      <i class="pi pi-dollar"></i>
                    </div>
                  </div>
                </div>

                <div class="card kpi-card">
                  <div class="kpi-row">
                    <div>
                      <p class="kpi-label">Órdenes Pendientes</p>
                      <p class="kpi-value">
                        {{ pendingOrders.length + pendingReplenishments.length }}
                      </p>
                      <p class="kpi-sub">
                        {{ pendingOrders.length }} pedidos + {{ pendingReplenishments.length }}
                        reabast.
                      </p>
                    </div>
                    <div class="kpi-icon tone-amber">
                      <i class="pi pi-clock"></i>
                    </div>
                  </div>
                </div>
              </div>

              <div class="card">
                <div class="card-header abc-window-head">
                  <i class="pi pi-chart-bar"></i>
                  <h3 class="card-title">Rotación ABC de Productos</h3>
                  <Select
                    v-model="dateRange"
                    :options="dateOptions"
                    option-label="label"
                    option-value="value"
                    class="abc-range"
                    :disabled="loadingABC"
                  />
                </div>

                <div class="card-body">
                  <div v-if="loadingABC" class="abc-loading">
                    <i class="pi pi-spinner pi-spin"></i>
                    <p>Cargando datos de rotación...</p>
                  </div>
                  <div v-else-if="!abcRotationData || !abcRotationData.productos || abcRotationData.productos.length === 0" class="abc-empty">
                    <i class="pi pi-info-circle"></i>
                    <p>No hay datos de comercialización para el periodo seleccionado</p>
                  </div>
                  <template v-else>
                    <div class="abc-bar">
                      <div
                        class="abc-segment a"
                        :style="{ width: pct(classA.length) }"
                      >
                        A ({{ classA.length }})
                      </div>
                      <div
                        class="abc-segment b"
                        :style="{ width: pct(classB.length) }"
                      >
                        B ({{ classB.length }})
                      </div>
                      <div
                        class="abc-segment c"
                        :style="{ width: pct(classC.length) }"
                      >
                        C ({{ classC.length }})
                      </div>
                    </div>

                    <div class="abc-list">
                      <div
                        v-for="product in sortedByRotation"
                        :key="product.id_producto"
                        class="abc-row"
                      >
                        <div class="abc-name">
                          <p class="truncate">{{ product.nombre }}</p>
                          <p>{{ product.codigo_sku }}</p>
                        </div>
                        <div class="abc-track-wrap">
                          <div class="abc-track">
                            <div
                              class="abc-fill"
                              :class="product.clasificacion.toLowerCase()"
                              :style="{ width: barWidth(product.unidades_vendidas) }"
                            ></div>
                            <div class="abc-track-labels">
                              <span>Clase {{ product.clasificacion }}</span>
                              <span>{{ product.unidades_vendidas }} u. ({{ product.participacion_porcentaje }}%)</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </template>
                </div>
              </div>

              <AbcSummaryGrid
                v-if="abcRotationData"
                :class-a="classA"
                :class-b="classB"
                :class-c="classC"
              />
            </div>
          </TabPanel>

          <TabPanel value="aprobaciones">
            <div class="stack-6">
              <div class="card">
                <div class="card-header">
                  <i class="pi pi-box"></i>
                  <h3 class="card-title">Aprobación de Pedidos</h3>
                  <Tag
                    v-if="pendingOrders.length > 0"
                    severity="warn"
                    :value="`${pendingOrders.length} pendientes`"
                    style="margin-left: auto"
                  />
                </div>

                <div class="approval-list">
                  <div v-for="order in app.orders" :key="order.id" class="approval-row">
                    <div class="approval-grid">
                      <div class="approval-main">
                        <div class="approval-head">
                          <p class="approval-id">Pedido #{{ order.id.slice(-4) }}</p>
                          <Tag :severity="orderSeverity(order.status)">
                            <i :class="`pi ${orderIcon(order.status)}`"></i>
                            <span>{{ orderLabel(order.status) }}</span>
                          </Tag>
                        </div>

                        <p class="approval-meta">
                          {{ order.createdAt }} - {{ order.createdBy }}
                          <template v-if="order.clientName"> | Cliente: {{ order.clientName }}</template>
                        </p>

                        <div class="stack-1">
                          <div
                            v-for="item in order.items"
                            :key="item.productId"
                            class="order-line"
                          >
                            <span>{{ item.productName }}</span>
                            <span>
                              {{ item.quantity }} x ${{ item.price.toFixed(2) }} = ${{
                                (item.quantity * item.price).toFixed(2)
                              }}
                            </span>
                          </div>
                        </div>

                        <p class="approval-total">Total: ${{ order.total.toFixed(2) }}</p>
                      </div>

                      <div v-if="order.status === 'pendiente'" class="approval-actions">
                        <Button severity="success" size="small" @click="approveOrder(order.id)">
                          <i class="pi pi-check"></i>
                          <span>Aprobar</span>
                        </Button>
                        <Button
                          severity="danger"
                          outlined
                          size="small"
                          @click="rejectOrder(order.id)"
                        >
                          <i class="pi pi-times"></i>
                          <span>Rechazar</span>
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div v-if="app.orders.length === 0" class="empty-state">
                    <i class="pi pi-inbox"></i>
                    <p>No hay pedidos registrados.</p>
                  </div>
                </div>
              </div>

              <div class="card">
                <div class="card-header">
                  <i class="pi pi-truck"></i>
                  <h3 class="card-title">Aprobación de Reabastecimiento</h3>
                  <Tag
                    v-if="pendingReplenishments.length > 0"
                    severity="warn"
                    :value="`${pendingReplenishments.length} pendientes`"
                    style="margin-left: auto"
                  />
                </div>

                <div class="approval-list">
                  <div
                    v-for="request in app.replenishments"
                    :key="request.id"
                    class="approval-row"
                  >
                    <div class="approval-grid">
                      <div class="approval-main">
                        <div class="approval-head">
                          <p class="approval-id">Solicitud #{{ request.id.slice(-4) }}</p>
                          <Tag :severity="replenishmentSeverity(request.status)">
                            <span>{{ replenishmentLabel(request.status) }}</span>
                          </Tag>
                          <Tag
                            v-if="request.requiresApproval"
                            severity="danger"
                            :value="`Requiere aprobación (>${app.config.approvalThreshold})`"
                          />
                        </div>

                        <p class="approval-meta">
                          {{ request.supplier }} | {{ request.createdAt }} |
                          {{ request.createdBy }}
                        </p>

                        <div class="stack-1">
                          <div
                            v-for="item in request.items"
                            :key="item.productId"
                            class="order-line"
                          >
                            <span>{{ item.productName }}</span>
                            <span>{{ item.quantity }} x ${{ item.price.toFixed(2) }}</span>
                          </div>
                        </div>

                        <p class="approval-total">Total: ${{ request.total.toFixed(2) }}</p>
                      </div>

                      <div
                        v-if="request.status === 'pendiente_aprobacion'"
                        class="approval-actions"
                      >
                        <Button
                          severity="success"
                          size="small"
                          @click="approveReplenishment(request.id)"
                        >
                          <i class="pi pi-check"></i>
                          <span>Aprobar y enviar</span>
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div v-if="app.replenishments.length === 0" class="empty-state">
                    <i class="pi pi-truck"></i>
                    <p>No hay solicitudes de reabastecimiento.</p>
                  </div>
                </div>
              </div>
            </div>
          </TabPanel>

          <TabPanel value="usuarios">
            <div class="stack-6">
              <UsuariosCard />

              <div class="card info-card">
                <div class="info-row">
                  <i class="pi pi-shield"></i>
                  <div>
                    <h4 class="info-title">Política de Activación</h4>
                    <p class="info-text">
                      No se permite desactivar al último Gerente activo. Los usuarios desactivados
                      pierden acceso al sistema pero sus registros se conservan.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </TabPanel>

          <TabPanel value="auditoria">
            <div class="stack-6">
              <div class="card info-card">
                <div class="info-row">
                  <i class="pi pi-lock"></i>
                  <div>
                    <h4 class="info-title">Bitácora de Auditoría Inmutable</h4>
                    <p class="info-text">
                      Registro automático de todos los cambios manuales de stock, modificaciones de
                      punto de reorden y cambios de estado de usuarios. Solo lectura.
                    </p>
                  </div>
                </div>
              </div>

              <AuditoriaTable />
            </div>
          </TabPanel>

          <TabPanel value="config">
            <ConfigUmbralesCard />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Button from 'primevue/button';
import Select from 'primevue/select';
import Tabs from 'primevue/tabs';
import TabList from 'primevue/tablist';
import Tab from 'primevue/tab';
import TabPanels from 'primevue/tabpanels';
import TabPanel from 'primevue/tabpanel';
import Tag from 'primevue/tag';
import AbcSummaryGrid from '@/components/cards/AbcSummaryGrid.vue';
import AuditoriaTable from '@/components/cards/AuditoriaTable.vue';
import ConfigUmbralesCard from '@/components/cards/ConfigUmbralesCard.vue';
import UsuariosCard from '@/components/cards/UsuariosCard.vue';
import {
  app,
  pendingReplenishments,
  updateOrderStatus,
  updateReplenishmentStatus,
} from '@/stores/app';
import type { OrderStatus, ReplenishmentStatus } from '@/types';
import { commercialApi } from '@/lib/api';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

const activeTab = ref('dashboard');
const dateRange = ref('30');

const dateOptions = [
  { label: 'Últimos 7 días', value: '7' },
  { label: 'Últimos 30 días', value: '30' },
  { label: 'Últimos 90 días', value: '90' },
];

const abcRotationData = ref<{
  productos: Array<{
    id_producto: string;
    codigo_sku: string;
    nombre: string;
    unidades_vendidas: number;
    participacion_porcentaje: number;
    clasificacion: string;
  }>;
  resumen: { A: number; B: number; C: number };
} | null>(null);

const loadingABC = ref(false);

const classA = computed(() => (abcRotationData.value?.productos ?? []).filter((p) => p.clasificacion === 'A'));
const classB = computed(() => (abcRotationData.value?.productos ?? []).filter((p) => p.clasificacion === 'B'));
const classC = computed(() => (abcRotationData.value?.productos ?? []).filter((p) => p.clasificacion === 'C'));
const totalSold = computed(() => (abcRotationData.value?.productos ?? []).reduce((sum, p) => sum + p.unidades_vendidas, 0));
const pendingOrders = computed(() => app.orders.filter((o) => o.status === 'pendiente'));

const preventiveOrders = computed(() => app.orders.filter((o) => o.createdBy !== 'Sistema'));
const confirmedPreventive = computed(() =>
  app.orders.filter((o) => o.status === 'confirmado' || o.status === 'despachado'),
);
const effectiveness = computed(() =>
  preventiveOrders.value.length > 0
    ? Math.round((confirmedPreventive.value.length / preventiveOrders.value.length) * 100)
    : 100,
);
const stockBreaks = computed(() => app.products.filter((p) => p.stock === 0).length);
const periodSales = computed(() =>
  app.products.reduce((sum, p) => sum + p.soldCount * p.price, 0),
);
const maxSold = computed(() => Math.max(...app.products.map((p) => p.soldCount), 1));
const sortedByRotation = computed(() =>
  [...(abcRotationData.value?.productos ?? [])].sort((a, b) => b.unidades_vendidas - a.unidades_vendidas),
);

async function loadABCRotation() {
  loadingABC.value = true;
  try {
    const days = parseInt(dateRange.value);
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);

    const fechaInicio = startDate.toISOString().split('T')[0];
    const fechaFin = endDate.toISOString().split('T')[0];

    const data = await commercialApi.getABCRotation(fechaInicio, fechaFin);
    abcRotationData.value = data;
  } catch (error) {
    console.error('[GerenteView] Error al cargar rotación ABC:', error);
    abcRotationData.value = null;
  } finally {
    loadingABC.value = false;
  }
}

watch(dateRange, () => {
  loadABCRotation();
}, { immediate: true });

function pct(count: number) {
  return `${(count / Math.max(1, app.products.length)) * 100}%`;
}

function barWidth(soldCount: number) {
  return `${(soldCount / maxSold.value) * 100}%`;
}

function orderSeverity(status: OrderStatus): Severity {
  if (status === 'pendiente') return 'warn';
  if (status === 'aprobado' || status === 'confirmado') return 'success';
  if (status === 'rechazado') return 'danger';
  if (status === 'despachado' || status === 'en_transito') return 'info';
  return 'secondary';
}

function orderLabel(status: OrderStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
}

function orderIcon(status: OrderStatus) {
  if (status === 'pendiente' || status === 'borrador') return 'pi-clock';
  if (status === 'aprobado' || status === 'confirmado') return 'pi-check';
  if (status === 'rechazado') return 'pi-times';
  if (status === 'despachado' || status === 'en_transito') return 'pi-truck';
  return 'pi-file';
}

function replenishmentSeverity(status: ReplenishmentStatus): Severity {
  if (status === 'pendiente_aprobacion') return 'warn';
  if (status === 'enviada') return 'info';
  if (status === 'en_transito') return 'info';
  return 'success';
}

function replenishmentLabel(status: ReplenishmentStatus) {
  if (status === 'pendiente_aprobacion') return 'Pendiente';
  if (status === 'enviada') return 'Enviada';
  if (status === 'en_transito') return 'En tránsito';
  return 'Recibida';
}

function approveOrder(id: string) {
  updateOrderStatus(id, 'aprobado');
}

function rejectOrder(id: string) {
  updateOrderStatus(id, 'rechazado');
}

function approveReplenishment(id: string) {
  updateReplenishmentStatus(id, 'enviada');
}
</script>

<style scoped>
.abc-window-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.abc-range {
  margin-left: auto;
  width: auto;
}

.abc-bar {
  display: flex;
  height: 2rem;
  overflow: hidden;
  border-radius: var(--radius-sm);
  margin-bottom: 1rem;
}

.abc-segment {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
  overflow: hidden;
  white-space: nowrap;
}

.abc-segment.a {
  background: linear-gradient(90deg, var(--ice-400), var(--ice-600));
}

.abc-segment.b {
  background: linear-gradient(90deg, var(--amber-400), var(--amber-500));
}

.abc-segment.c {
  background: linear-gradient(90deg, var(--frost-300), var(--frost-400));
}

.abc-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.abc-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.abc-name {
  width: 11rem;
  flex-shrink: 0;
}

.abc-name p:first-child {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--frost-700);
}

.abc-name p:last-child {
  font-size: 0.7rem;
  color: var(--frost-400);
}

.abc-track-wrap {
  min-width: 0;
  flex: 1;
}

.abc-track {
  position: relative;
  height: 1.75rem;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--frost-100);
}

.abc-fill {
  height: 100%;
  border-radius: var(--radius-sm);
  transition: width 0.7s ease;
}

.abc-fill.a {
  background: linear-gradient(90deg, var(--ice-400), var(--ice-600));
}

.abc-fill.b {
  background: linear-gradient(90deg, var(--amber-400), var(--amber-500));
}

.abc-fill.c {
  background: linear-gradient(90deg, var(--frost-300), var(--frost-400));
}

.abc-track-labels {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0.5rem;
  font-size: 0.7rem;
  font-weight: 500;
  color: var(--frost-800);
}

.abc-loading,
.abc-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  gap: 0.5rem;
  color: var(--frost-500);
}

.abc-loading i,
.abc-empty i {
  font-size: 1.5rem;
}

.abc-loading p,
.abc-empty p {
  font-size: 0.85rem;
}

.approval-list {
  display: flex;
  flex-direction: column;
}

.approval-row {
  padding: 1rem 1.25rem;
  border-top: 1px solid var(--frost-100);
}

.approval-row:first-child {
  border-top: 0;
}

.approval-grid {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.approval-main {
  min-width: 0;
  flex: 1;
}

.approval-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.25rem;
}

.approval-id {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--frost-700);
}

.approval-meta {
  margin-bottom: 0.5rem;
  font-size: 0.72rem;
  color: var(--frost-400);
}

.approval-total {
  margin-top: 0.5rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--ice-600);
}

.approval-actions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex-shrink: 0;
}

.info-card {
  padding: 1.25rem;
}

.info-row {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

.info-row > i {
  margin-top: 0.15rem;
  color: var(--ice-600);
  font-size: 1.1rem;
}

.info-title {
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--frost-800);
}

.info-text {
  margin-top: 0.25rem;
  font-size: 0.85rem;
  line-height: 1.55;
  color: var(--frost-500);
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (min-width: 640px) {
  .approval-grid {
    flex-direction: row;
    align-items: flex-start;
    justify-content: space-between;
  }
}
</style>
