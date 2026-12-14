<script setup lang="ts">
import { computed, ref } from 'vue';
import Button from 'primevue/button';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import InputNumber from 'primevue/inputnumber';
import Select from 'primevue/select';
import Tabs from 'primevue/tabs';
import TabList from 'primevue/tablist';
import Tab from 'primevue/tab';
import TabPanels from 'primevue/tabpanels';
import TabPanel from 'primevue/tabpanel';
import Tag from 'primevue/tag';
import ToggleSwitch from 'primevue/toggleswitch';
import {
  app,
  pendingReplenishments,
  updateConfig,
  updateOrderStatus,
  updateReplenishmentStatus,
} from '@/stores/app';
import type { AuditLogEntry, OrderStatus, ReplenishmentStatus } from '@/types';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

const activeTab = ref('dashboard');
const dateRange = ref('30');
const saved = ref(false);
const configForm = ref({ ...app.config });

const dateOptions = [
  { label: 'Últimos 7 días', value: '7' },
  { label: 'Últimos 30 días', value: '30' },
  { label: 'Últimos 90 días', value: '90' },
];

const demoUsers = ref([
  {
    id: 'u1',
    name: 'Marta Rivas',
    email: 'gerente@helados.test',
    role: 'Gerente',
    initial: 'M',
    tone: 'tone-ice',
    severity: 'info' as Severity,
    active: true,
    locked: true,
  },
  {
    id: 'u2',
    name: 'Carlos Bodega',
    email: 'bodeguero@helados.test',
    role: 'Bodeguero',
    initial: 'C',
    tone: 'tone-amber',
    severity: 'warn' as Severity,
    active: true,
    locked: false,
  },
  {
    id: 'u3',
    name: 'Ana Torres',
    email: 'vendedor@helados.test',
    role: 'Vendedor',
    initial: 'A',
    tone: 'tone-emerald',
    severity: 'success' as Severity,
    active: true,
    locked: false,
  },
  {
    id: 'u4',
    name: 'Pedro León',
    email: 'cliente@helados.test',
    role: 'Cliente',
    initial: 'P',
    tone: 'tone-frost',
    severity: 'secondary' as Severity,
    active: true,
    locked: false,
  },
]);

const classA = computed(() => app.products.filter((p) => p.abcClass === 'A'));
const classB = computed(() => app.products.filter((p) => p.abcClass === 'B'));
const classC = computed(() => app.products.filter((p) => p.abcClass === 'C'));
const totalSold = computed(() => app.products.reduce((sum, p) => sum + p.soldCount, 0));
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
  [...app.products].sort((a, b) => b.soldCount - a.soldCount),
);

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

function formatDate(timestamp: string) {
  return new Date(timestamp).toLocaleString('es');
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

function saveConfig() {
  updateConfig(configForm.value);
  saved.value = true;
  window.setTimeout(() => (saved.value = false), 3000);
}

function auditAction(log: AuditLogEntry) {
  return log.action;
}
</script>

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
                  />
                </div>

                <div class="card-body">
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
                      :key="product.id"
                      class="abc-row"
                    >
                      <div class="abc-name">
                        <p class="truncate">{{ product.name }}</p>
                        <p>{{ product.sku }}</p>
                      </div>
                      <div class="abc-track-wrap">
                        <div class="abc-track">
                          <div
                            class="abc-fill"
                            :class="product.abcClass.toLowerCase()"
                            :style="{ width: barWidth(product.soldCount) }"
                          ></div>
                          <div class="abc-track-labels">
                            <span>Clase {{ product.abcClass }}</span>
                            <span>{{ product.soldCount }} u.</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="abc-summary-grid">
                <div class="card abc-summary">
                  <div class="abc-summary-head">
                    <div class="abc-summary-icon tone-ice">
                      <i class="pi pi-chart-line"></i>
                    </div>
                    <h4 class="card-title">Clase A - Alta Rotación</h4>
                  </div>
                  <p class="abc-summary-value text-ice">{{ classA.length }}</p>
                  <p class="abc-summary-note">
                    {{ classA.reduce((sum, p) => sum + p.soldCount, 0) }} unidades vendidas
                  </p>
                </div>

                <div class="card abc-summary b">
                  <div class="abc-summary-head">
                    <div class="abc-summary-icon tone-amber">
                      <i class="pi pi-chart-bar"></i>
                    </div>
                    <h4 class="card-title">Clase B - Media Rotación</h4>
                  </div>
                  <p class="abc-summary-value text-amber">{{ classB.length }}</p>
                  <p class="abc-summary-note">
                    {{ classB.reduce((sum, p) => sum + p.soldCount, 0) }} unidades vendidas
                  </p>
                </div>

                <div class="card abc-summary c">
                  <div class="abc-summary-head">
                    <div class="abc-summary-icon tone-frost">
                      <i class="pi pi-chart-line"></i>
                    </div>
                    <h4 class="card-title">Clase C - Baja Rotación</h4>
                  </div>
                  <p class="abc-summary-value text-frost">{{ classC.length }}</p>
                  <p class="abc-summary-note">
                    {{ classC.reduce((sum, p) => sum + p.soldCount, 0) }} unidades vendidas
                  </p>
                </div>
              </div>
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
              <div class="card">
                <div class="card-header">
                  <i class="pi pi-users"></i>
                  <h3 class="card-title">Gestión de Usuarios</h3>
                </div>

                <div>
                  <div v-for="user in demoUsers" :key="user.id" class="user-row">
                    <div class="user-row-main">
                      <div class="user-row-avatar" :class="user.tone">{{ user.initial }}</div>
                      <div>
                        <p class="user-row-name">{{ user.name }}</p>
                        <p class="user-row-mail">{{ user.email }}</p>
                      </div>
                    </div>

                    <div class="user-row-actions">
                      <Tag :severity="user.severity" :value="user.role" />
                      <ToggleSwitch
                        v-if="!user.locked"
                        v-model="user.active"
                        aria-label="Activar o desactivar usuario"
                      />
                      <Tag v-else severity="success" value="Activo" />
                    </div>
                  </div>
                </div>
              </div>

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

              <div class="card">
                <DataTable :value="app.auditLogs" data-key="id" class="data-table">
                  <Column field="user" header="Usuario">
                    <template #body="{ data }">
                      <span class="table-strong">{{ data.user }}</span>
                    </template>
                  </Column>
                  <Column header="Fecha / Hora">
                    <template #body="{ data }">
                      <span class="table-note">{{ formatDate(data.timestamp) }}</span>
                    </template>
                  </Column>
                  <Column header="Acción">
                    <template #body="{ data }">
                      <Tag severity="info" :value="auditAction(data)" />
                    </template>
                  </Column>
                  <Column field="entity" header="Entidad">
                    <template #body="{ data }">
                      <span class="table-name">{{ data.entity }}</span>
                    </template>
                  </Column>
                  <Column header="Valor Anterior">
                    <template #body="{ data }">
                      <span class="text-red">{{ data.oldValue }}</span>
                    </template>
                  </Column>
                  <Column header="Valor Nuevo">
                    <template #body="{ data }">
                      <span class="text-emerald">{{ data.newValue }}</span>
                    </template>
                  </Column>
                </DataTable>
              </div>
            </div>
          </TabPanel>

          <TabPanel value="config">
            <div class="card">
              <div class="card-header">
                <i class="pi pi-sliders-h"></i>
                <h3 class="card-title">Umbrales Globales</h3>
              </div>

              <div class="card-body">
                <div class="config-field">
                  <label class="config-label" for="config-threshold">
                    Monto de Aprobación de Compras (USD)
                  </label>
                  <p class="config-hint">
                    Las solicitudes de reabastecimiento que superen este monto requieren aprobación
                    explícita del Gerente.
                  </p>
                  <InputNumber
                    id="config-threshold"
                    v-model="configForm.approvalThreshold"
                    :min="0"
                    class="w-full"
                  />
                </div>

                <div class="config-field">
                  <label class="config-label" for="config-expiry">
                    Días de Expiración de Borradores
                  </label>
                  <p class="config-hint">
                    Los borradores de pedido expiran automáticamente después de este número de
                    días.
                  </p>
                  <InputNumber
                    id="config-expiry"
                    v-model="configForm.draftExpiryDays"
                    :min="1"
                    class="w-full"
                  />
                </div>

                <div class="config-field config-grid-2">
                  <div>
                    <label class="config-label" for="config-effectiveness">
                      Meta de Efectividad Preventiva (%)
                    </label>
                    <InputNumber
                      id="config-effectiveness"
                      v-model="configForm.preventiveEffectivenessTarget"
                      :min="0"
                      :max="100"
                      class="w-full"
                    />
                  </div>
                  <div>
                    <label class="config-label" for="config-breaks">
                      Meta de Roturas de Stock
                    </label>
                    <InputNumber
                      id="config-breaks"
                      v-model="configForm.stockBreakTarget"
                      :min="0"
                      class="w-full"
                    />
                  </div>
                </div>

                <div class="flex items-center gap-3 mt-4">
                  <Button @click="saveConfig">
                    <i class="pi pi-check"></i>
                    <span>Guardar Configuración</span>
                  </Button>
                  <span v-if="saved" class="saved-note">Configuración guardada correctamente.</span>
                </div>
              </div>
            </div>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  </div>
</template>
