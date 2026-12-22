<template>
  <div class="stack-6">
    <div class="kpi-grid">
      <KpiCard
        icon="pi-box"
        label="Stock Total"
        :value="totalStock"
        sublabel="unidades en bodega"
        tone="ice"
      />
      <KpiCard
        icon="pi-exclamation-triangle"
        label="Alertas Críticas"
        :value="criticalProducts.length"
        sublabel="productos bajo reorden"
        tone="red"
      />
      <KpiCard
        icon="pi-truck"
        label="Por Despachar"
        :value="confirmedOrders.length"
        sublabel="pedidos confirmados"
        tone="amber"
      />
      <KpiCard
        icon="pi-file"
        label="Movimientos Kardex"
        :value="app.movements.length"
        sublabel="registros totales"
        tone="emerald"
      />
    </div>

    <div v-if="criticalProducts.length > 0" class="card critical-card">
      <div class="critical-head">
        <div class="critical-title">
          <i class="pi pi-exclamation-triangle"></i>
          <span>Alertas de Stock Crítico ({{ criticalProducts.length }})</span>
        </div>
        <Button severity="danger" size="small" @click="openReplenishFromAlert">
          <i class="pi pi-truck"></i>
          <span>Generar Solicitud de Compra</span>
        </Button>
      </div>

      <div>
        <div v-for="product in criticalProducts" :key="product.id" class="critical-row">
          <div class="critical-main">
            <span
              class="pulse-dot"
              :class="product.stock < product.reorderPoint / 2 ? 'critical' : 'warning'"
            ></span>
            <div>
              <p class="critical-name">{{ product.name }}</p>
              <p class="critical-sub">{{ product.sku }} | Lote: {{ product.batch }}</p>
            </div>
          </div>

          <div class="critical-actions">
            <div class="fea-block">
              <p class="critical-label">Actual / Reorden</p>
              <p class="critical-count">
                <span
                  :class="
                    product.stock < product.reorderPoint / 2 ? 'text-red' : 'text-amber'
                  "
                  style="font-weight: 700"
                >
                  {{ product.stock }}
                </span>
                <span class="muted"> / {{ product.reorderPoint }}</span>
              </p>
            </div>

            <Tag :severity="criticalStatusSeverity(product)">
              <span>{{ criticalStatusLabel(product) }}</span>
            </Tag>

            <Button
              severity="secondary"
              outlined
              rounded
              size="small"
              title="Ajustar punto de reorden"
              aria-label="Ajustar punto de reorden"
              @click="openReorder(product)"
            >
              <i class="pi pi-sliders-h"></i>
            </Button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="unconfiguredProducts.length > 0" class="card warning-card">
      <div class="card-header">
        <i class="pi pi-info-circle text-amber"></i>
        <h3 class="card-title">Productos sin punto de reorden configurado ({{ unconfiguredProducts.length }})</h3>
      </div>
      <div>
        <div v-for="product in unconfiguredProducts" :key="product.id" class="critical-row">
          <div class="critical-main">
            <div>
              <p class="critical-name">{{ product.name }}</p>
              <p class="critical-sub">{{ product.sku }} | Stock actual: {{ product.stock }}</p>
            </div>
          </div>
          <div class="critical-actions">
            <Tag severity="secondary" value="Sin configurar" />
            <Button
              severity="secondary"
              outlined
              rounded
              size="small"
              title="Configurar punto de reorden"
              aria-label="Configurar punto de reorden"
              @click="openReorder(product)"
            >
              <i class="pi pi-sliders-h"></i>
            </Button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="confirmedOrders.length > 0" class="card">
      <div class="card-header">
        <i class="pi pi-truck text-amber"></i>
        <h3 class="card-title">Consola de Despacho</h3>
        <Tag
          severity="warn"
          :value="`${confirmedOrders.length} por despachar`"
          style="margin-left: auto"
        />
      </div>

      <div>
        <div v-for="order in confirmedOrders" :key="order.id" class="list-row">
          <div class="list-row-grid">
            <div class="list-row-main">
              <div class="list-row-head">
                <p class="list-row-id">Pedido #{{ order.id.slice(-4) }}</p>
                <span v-if="order.clientName" class="list-row-meta">- {{ order.clientName }}</span>
              </div>
              <div class="stack-1">
                <div v-for="item in order.items" :key="item.productId" class="order-line">
                  <span>{{ item.productName }}</span>
                  <span>{{ item.quantity }} u.</span>
                </div>
              </div>
            </div>

            <div class="list-row-actions">
              <span class="order-total">${{ order.total.toFixed(2) }}</span>
              <Button severity="success" size="small" @click="dispatchOrder(order.id)">
                <i class="pi pi-check"></i>
                <span>Marcar Despachado</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="app.replenishments.length > 0" class="card">
      <div class="card-header">
        <i class="pi pi-truck"></i>
        <h3 class="card-title">Solicitudes de Reabastecimiento</h3>
      </div>

      <div>
        <div v-for="request in app.replenishments" :key="request.id" class="list-row">
          <div class="list-row-grid">
            <div class="list-row-main">
              <div class="list-row-head">
                <p class="list-row-id">Solicitud #{{ request.id.slice(-4) }}</p>
                <Tag :severity="replenishmentSeverity(request.status)">
                  <i :class="`pi ${replenishmentIcon(request.status)}`"></i>
                  <span>{{ replenishmentLabel(request.status) }}</span>
                </Tag>
              </div>

              <p class="list-row-meta">
                {{ request.supplier }} | {{ request.createdAt }} | {{ request.createdBy }}
              </p>

              <div class="stack-1">
                <div v-for="item in request.items" :key="item.productId" class="order-line">
                  <span>{{ item.productName }}</span>
                  <span>{{ item.quantity }} x ${{ item.price.toFixed(2) }}</span>
                </div>
              </div>

              <p class="list-row-total">Total: ${{ request.total.toFixed(2) }}</p>
            </div>

            <div class="list-row-actions">
              <Button
                v-if="request.status === 'enviada'"
                severity="secondary"
                outlined
                size="small"
                @click="updateReplenishmentStatus(request.id, 'en_transito')"
              >
                <i class="pi pi-truck"></i>
                <span>Marcar en tránsito</span>
              </Button>
              <Button
                v-if="request.status === 'en_transito'"
                severity="success"
                size="small"
                @click="updateReplenishmentStatus(request.id, 'recibida')"
              >
                <i class="pi pi-check"></i>
                <span>Marcar recibida</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="table-toolbar">
        <div class="table-toolbar-title">
          <i class="pi pi-box"></i>
          <h3 class="card-title">Catálogo de Productos</h3>
        </div>

        <div class="table-actions">
          <IconField class="search-input">
            <InputIcon class="pi pi-search" />
            <InputText v-model="search" placeholder="Buscar por nombre o SKU..." />
          </IconField>

          <Select
            v-model="categoryFilter"
            :options="categoryOptions"
            option-label="label"
            option-value="value"
            class="category-select"
          />

          <Button size="small" @click="openMovement">
            <i class="pi pi-plus"></i>
            <span>Movimiento</span>
          </Button>
          <Button size="small" severity="secondary" outlined @click="openReplenish">
            <i class="pi pi-truck"></i>
            <span>Reabastecer</span>
          </Button>
          <Button
            size="small"
            severity="secondary"
            outlined
            @click="showSuppliers = true"
          >
            <i class="pi pi-building"></i>
            <span>Proveedores</span>
          </Button>
        </div>
      </div>

      <div class="data-table-wrap">
        <DataTable
          :value="filteredProducts"
          data-key="id"
          class="data-table"
          :paginator="filteredProducts.length > 10"
          :rows="10"
        >
          <Column field="sku" header="SKU">
            <template #body="{ data }">
              <span class="table-sku">{{ data.sku }}</span>
            </template>
          </Column>
          <Column field="name" header="Producto">
            <template #body="{ data }">
              <span class="table-name">{{ data.name }}</span>
            </template>
          </Column>
          <Column field="category" header="Categoría" />
          <Column header="Precio">
            <template #body="{ data }">
              <span class="table-money">${{ data.price.toFixed(2) }}</span>
            </template>
          </Column>
          <Column header="Stock">
            <template #body="{ data }">
              <span class="table-strong">{{ data.stock }}</span>
            </template>
          </Column>
          <Column field="reorderPoint" header="Reorden" />
          <Column header="Estado">
            <template #body="{ data }">
              <Tag :severity="stockSeverity(data)" :value="stockLabel(data)" />
            </template>
          </Column>
          <Column header="ABC">
            <template #body="{ data }">
              <Tag :severity="abcSeverity(data.abcClass)" :value="`Clase ${data.abcClass}`" />
            </template>
          </Column>
          <Column header="Activo">
            <template #body="{ data }">
              <ToggleSwitch
                :model-value="data.isActive"
                aria-label="Activar o desactivar producto"
                @update:model-value="toggleProductActive(data.id)"
              />
            </template>
          </Column>
        </DataTable>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <i class="pi pi-file"></i>
        <h3 class="card-title">Kardex - Historial de Movimientos</h3>
      </div>

      <div class="kardex-filters">
        <InputText
          v-model="kardexFilters.q"
          placeholder="Buscar por nombre o SKU"
          aria-label="Buscar por nombre o SKU"
          @keyup.enter="applyKardexFilters"
        />
        <InputText v-model="kardexFilters.desde" type="date" aria-label="Fecha desde" />
        <InputText v-model="kardexFilters.hasta" type="date" aria-label="Fecha hasta" />
        <Select
          v-model="kardexFilters.tipo"
          :options="kardexTypeOptions"
          option-label="label"
          option-value="value"
          placeholder="Tipo de movimiento"
          class="kardex-type-select"
        />
        <Button icon="pi pi-search" label="Filtrar" :loading="kardexLoading" @click="applyKardexFilters" />
        <Button
          icon="pi pi-refresh"
          severity="secondary"
          outlined
          aria-label="Limpiar filtros"
          @click="clearKardexFilters"
        />
      </div>

      <div v-if="recentMovements.length === 0" class="empty-state">
        <i class="pi pi-file"></i>
        <p>Sin movimientos en el periodo seleccionado.</p>
        <small>Ajusta los filtros de búsqueda o fecha para ver otros resultados.</small>
      </div>

      <div v-else class="data-table-wrap">
        <DataTable :value="recentMovements" data-key="id" class="data-table">
          <Column field="date" header="Fecha" />
          <Column field="productName" header="Producto">
            <template #body="{ data }">
              <span class="table-name">{{ data.productName }}</span>
            </template>
          </Column>
          <Column header="Tipo">
            <template #body="{ data }">
              <Tag :severity="movementSeverity(data.type)">
                <i :class="`pi ${movementIcon(data.type)}`"></i>
                <span>{{ movementLabel(data.type) }}</span>
              </Tag>
            </template>
          </Column>
          <Column header="Cantidad">
            <template #body="{ data }">
              <span class="table-strong">{{ data.quantity }}</span>
            </template>
          </Column>
          <Column header="Saldo">
            <template #body="{ data }">
              <span class="table-money">{{ data.saldoResultante ?? '-' }}</span>
            </template>
          </Column>
          <Column field="responsible" header="Responsable" />
          <Column header="Detalle">
            <template #body="{ data }">
              <span class="table-note">{{ movementDetail(data) }}</span>
              <span v-if="data.comprobante" class="table-note"> ({{ data.comprobante }})</span>
            </template>
          </Column>
        </DataTable>
      </div>
    </div>

    <Dialog
      v-model:visible="showForm"
      modal
      header="Registrar Movimiento Kardex"
      :style="{ width: 'min(28rem, 95vw)' }"
    >
      <form class="dialog-form" @submit.prevent="submitMovement">
        <Message v-if="movementError" severity="error" :closable="false">
          {{ movementError }}
        </Message>

        <div>
          <label class="field-label" for="movement-product">Producto</label>
          <Select
            id="movement-product"
            v-model="movementForm.productId"
            :options="productOptions"
            option-label="label"
            option-value="value"
            placeholder="Seleccionar producto..."
            class="w-full"
          />
        </div>

        <div>
          <span class="field-label">Tipo de Movimiento</span>
          <div class="type-buttons">
            <button
              v-for="type in movementTypes"
              :key="type"
              type="button"
              class="type-button"
              :class="[type, { active: movementForm.type === type }]"
              @click="movementForm.type = type"
            >
              <i :class="`pi ${movementIcon(type)}`"></i>
              <span>{{ movementLabel(type) }}</span>
            </button>
          </div>
        </div>

        <div>
          <label class="field-label" for="movement-qty">
            {{ movementForm.type === 'ajuste' ? 'Nuevo Saldo' : 'Cantidad' }}
          </label>
          <InputNumber
            id="movement-qty"
            v-model="movementForm.quantity"
            :min="movementForm.type === 'ajuste' ? 0 : 1"
            show-buttons
            class="w-full"
          />
        </div>

        <div v-if="movementForm.type === 'entrada'">
          <label class="field-label" for="movement-receipt">
            Guía de Remisión / Comprobante
          </label>
          <InputText
            id="movement-receipt"
            v-model="movementForm.comprobante"
            placeholder="Ej. GR-2026-050"
            class="w-full"
          />
        </div>

        <div v-if="movementForm.type === 'ajuste'">
          <label class="field-label" for="movement-justification">
            Justificación (obligatoria)
          </label>
          <InputText
            id="movement-justification"
            v-model="movementForm.justification"
            placeholder="Motivo del ajuste..."
            class="w-full"
            required
          />
        </div>

        <div>
          <label class="field-label" for="movement-responsible">Responsable</label>
          <InputText
            id="movement-responsible"
            v-model="movementForm.responsible"
            placeholder="Nombre del responsable..."
            class="w-full"
          />
        </div>

        <div>
          <label class="field-label" for="movement-note">Nota (opcional)</label>
          <InputText
            id="movement-note"
            v-model="movementForm.note"
            placeholder="Detalle del movimiento..."
            class="w-full"
          />
        </div>
      </form>

      <template #footer>
        <Button severity="secondary" outlined @click="showForm = false">
          <span>Cancelar</span>
        </Button>
        <Button @click="submitMovement">
          <i class="pi pi-check"></i>
          <span>Registrar</span>
        </Button>
      </template>
    </Dialog>

    <Dialog
      v-model:visible="showReplenish"
      modal
      header="Solicitud de Reabastecimiento"
      :style="{ width: 'min(34rem, 95vw)' }"
    >
      <div class="stack-4">
        <Message v-if="replenishResult" severity="success" :closable="false">
          {{ replenishResult }}
        </Message>
        <Message v-if="replenishError" severity="error" :closable="false">
          {{ replenishError }}
        </Message>

        <div>
          <label class="field-label" for="replenish-supplier">Proveedor</label>
          <Select
            id="replenish-supplier"
            v-model="replenishSupplierId"
            :options="app.suppliers"
            option-label="name"
            option-value="id"
            placeholder="Seleccionar proveedor..."
            class="w-full"
            @update:model-value="replenishError = ''"
          />

          <div v-if="selectedSupplier" class="supplier-box">
            <div class="supplier-line">
              <i class="pi pi-building"></i>
              <span>{{ selectedSupplier.name }}</span>
            </div>
            <div class="supplier-line">
              <i class="pi pi-hashtag"></i>
              <span>RUC: {{ selectedSupplier.ruc }}</span>
            </div>
            <div class="supplier-line">
              <i class="pi pi-map-marker"></i>
              <span>{{ selectedSupplier.address }}</span>
            </div>
            <div class="supplier-line">
              <i class="pi pi-envelope"></i>
              <span>{{ selectedSupplier.email }}</span>
            </div>
            <div class="supplier-line">
              <i class="pi pi-phone"></i>
              <span>{{ selectedSupplier.phone }}</span>
            </div>
          </div>
        </div>

        <div>
          <span class="field-label">Productos a solicitar</span>
          <div class="qty-list">
            <div v-for="product in app.products" :key="product.id" class="item-row">
              <div class="item-info">
                <p class="item-name truncate">{{ product.name }}</p>
                <p class="item-sub">Stock: {{ product.stock }} | ${{ product.price.toFixed(2) }}</p>
              </div>
              <InputNumber
                :model-value="replenishItems[product.id] ?? 0"
                :min="0"
                @update:model-value="(value) => setReplenishQty(product.id, value)"
              />
            </div>
          </div>
        </div>

        <div>
          <label class="field-label" for="replenish-note">Nota (opcional)</label>
          <InputText
            id="replenish-note"
            v-model="replenishNote"
            placeholder="Motivo de la solicitud..."
            class="w-full"
          />
        </div>

        <div class="dialog-notes">
          <span>
            Umbral de aprobación:
            <strong>${{ app.config.approvalThreshold }}</strong>
          </span>
          <span class="dialog-total">Total: ${{ replenishTotal.toFixed(2) }}</span>
        </div>
      </div>

      <template #footer>
        <Button @click="generateReplenishment">
          <i class="pi pi-truck"></i>
          <span>Generar Solicitud</span>
        </Button>
      </template>
    </Dialog>

    <ReorderDialog
      v-model:visible="showReorder"
      :product="reorderProduct"
      :quantity="reorderQty"
      @save="applyReorder"
    />

    <Dialog
      v-model:visible="showSuppliers"
      modal
      header="Gestión de Proveedores"
      :style="{ width: 'min(42rem, 95vw)' }"
    >
      <div class="stack-4">
        <IconField>
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="supplierSearch"
            placeholder="Buscar por nombre, RUC o correo..."
            class="w-full"
          />
        </IconField>

        <div>
          <div v-if="filteredSuppliers.length === 0" class="empty-state">
            <i class="pi pi-building"></i>
            <p>No hay proveedores registrados.</p>
            <small>Haz clic en "Nuevo proveedor" para agregar el primero.</small>
          </div>

          <div v-for="supplier in filteredSuppliers" :key="supplier.id" class="supplier-row">
            <div class="supplier-info">
              <p class="supplier-name">
                <i class="pi pi-building"></i>
                <span class="truncate">{{ supplier.name }}</span>
              </p>
              <div class="supplier-line">
                <i class="pi pi-hashtag"></i>
                <span>RUC: {{ supplier.ruc }}</span>
              </div>
              <div class="supplier-line">
                <i class="pi pi-map-marker"></i>
                <span>{{ supplier.address }}</span>
              </div>
              <div class="supplier-line">
                <i class="pi pi-envelope"></i>
                <span>{{ supplier.email }}</span>
              </div>
              <div class="supplier-line">
                <i class="pi pi-phone"></i>
                <span>{{ supplier.phone }}</span>
              </div>
            </div>

            <div class="supplier-actions">
              <Button
                severity="secondary"
                outlined
                rounded
                size="small"
                title="Editar"
                aria-label="Editar proveedor"
                @click="openSupplierForm(supplier)"
              >
                <i class="pi pi-pencil"></i>
              </Button>
              <Button
                severity="danger"
                text
                rounded
                size="small"
                title="Eliminar"
                aria-label="Eliminar proveedor"
                @click="handleDeleteSupplier(supplier.id)"
              >
                <i class="pi pi-trash"></i>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <Button @click="openSupplierForm()">
          <i class="pi pi-plus"></i>
          <span>Nuevo proveedor</span>
        </Button>
      </template>
    </Dialog>

    <Dialog
      v-model:visible="showSupplierForm"
      modal
      :header="editingSupplier ? 'Editar Proveedor' : 'Nuevo Proveedor'"
      :style="{ width: 'min(28rem, 95vw)' }"
    >
      <div class="dialog-form">
        <Message v-if="supplierError" severity="error" :closable="false">
          {{ supplierError }}
        </Message>

        <div>
          <label class="field-label" for="supplier-name">Nombre / Razón Social *</label>
          <IconField>
            <InputIcon class="pi pi-building" />
            <InputText
              id="supplier-name"
              v-model="supplierForm.name"
              placeholder="Ej. Helados Industrial S.A."
              class="w-full"
              required
            />
          </IconField>
        </div>

        <div>
          <label class="field-label" for="supplier-ruc">RUC *</label>
          <IconField>
            <InputIcon class="pi pi-hashtag" />
            <InputText
              id="supplier-ruc"
              v-model="supplierForm.ruc"
              placeholder="Ej. 0992345678001"
              class="w-full"
              required
            />
          </IconField>
        </div>

        <div>
          <label class="field-label" for="supplier-address">Dirección</label>
          <IconField>
            <InputIcon class="pi pi-map-marker" />
            <InputText
              id="supplier-address"
              v-model="supplierForm.address"
              placeholder="Ej. Av. Industrial 234, Guayaquil"
              class="w-full"
            />
          </IconField>
        </div>

        <div>
          <label class="field-label" for="supplier-email">Correo</label>
          <IconField>
            <InputIcon class="pi pi-envelope" />
            <InputText
              id="supplier-email"
              v-model="supplierForm.email"
              type="email"
              placeholder="proveedor@empresa.com"
              class="w-full"
            />
          </IconField>
        </div>

        <div>
          <label class="field-label" for="supplier-phone">Teléfono</label>
          <IconField>
            <InputIcon class="pi pi-phone" />
            <InputText
              id="supplier-phone"
              v-model="supplierForm.phone"
              placeholder="Ej. 04-2288-4567"
              class="w-full"
            />
          </IconField>
        </div>
      </div>

      <template #footer>
        <Button severity="secondary" outlined @click="showSupplierForm = false">
          <span>Cancelar</span>
        </Button>
        <Button @click="submitSupplier">
          <i class="pi pi-check"></i>
          <span>{{ editingSupplier ? 'Guardar cambios' : 'Crear proveedor' }}</span>
        </Button>
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import IconField from 'primevue/iconfield';
import InputIcon from 'primevue/inputicon';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Tag from 'primevue/tag';
import ToggleSwitch from 'primevue/toggleswitch';
import KpiCard from '@/components/KpiCard.vue';
import ReorderDialog from '@/components/dialogs/ReorderDialog.vue';
import {
  addMovement,
  addSupplier,
  app,
  createReplenishment,
  criticalProducts,
  deleteSupplier,
  dispatchOrder,
  getStockStatus,
  loadMovements,
  totalStock,
  toggleProductActive,
  updateProduct,
  updateReplenishmentStatus,
  updateSupplier,
} from '@/stores/app';
import type { InventoryMovementType } from '@/lib/api';
import type {
  ABCClass,
  KardexMovement,
  MovementType,
  Product,
  ReplenishmentStatus,
  Supplier,
} from '@/types';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

const movementTypes: MovementType[] = ['entrada', 'salida', 'ajuste'];
const kardexTypeOptions: Array<{ label: string; value: InventoryMovementType | null }> = [
  { label: 'Todos los tipos', value: null },
  { label: 'Entrada', value: 'ENTRADA' },
  { label: 'Salida', value: 'SALIDA' },
  { label: 'Ajuste positivo', value: 'AJUSTE_POSITIVO' },
  { label: 'Ajuste negativo', value: 'AJUSTE_NEGATIVO' },
];
const categoryOptions = [
  { label: 'Todas', value: 'all' },
  { label: 'Paletas', value: 'Paletas' },
  { label: 'Vasos', value: 'Vasos' },
  { label: 'Litros', value: 'Litros' },
  { label: 'Conos', value: 'Conos' },
  { label: 'Especiales', value: 'Especiales' },
];

const search = ref('');
const categoryFilter = ref('all');
const kardexFilters = reactive({
  q: '',
  desde: '',
  hasta: '',
  tipo: null as InventoryMovementType | null,
});
const kardexLoading = ref(false);

const showForm = ref(false);
const showReplenish = ref(false);
const showSuppliers = ref(false);
const showSupplierForm = ref(false);
const showReorder = ref(false);

const movementError = ref('');
const replenishError = ref('');
const replenishResult = ref('');
const supplierError = ref('');

const reorderProduct = ref<Product | null>(null);
const reorderQty = ref(0);
const editingSupplier = ref<Supplier | null>(null);
const supplierSearch = ref('');

const replenishSupplierId = ref('');
const replenishNote = ref('');
const replenishItems = ref<Record<string, number>>({});

const movementForm = reactive({
  productId: '',
  type: 'entrada' as MovementType,
  quantity: 1,
  responsible: '',
  note: '',
  justification: '',
  comprobante: '',
});

const supplierForm = reactive({
  name: '',
  ruc: '',
  address: '',
  email: '',
  phone: '',
});

const confirmedOrders = computed(() => app.orders.filter((o) => o.status === 'confirmado'));
const recentMovements = computed(() => app.movements.slice(0, 20));

async function applyKardexFilters() {
  kardexLoading.value = true;
  try {
    await loadMovements({
      q: kardexFilters.q,
      desde: kardexFilters.desde,
      hasta: kardexFilters.hasta,
      tipo: kardexFilters.tipo ?? undefined,
    });
  } finally {
    kardexLoading.value = false;
  }
}

async function clearKardexFilters() {
  kardexFilters.q = '';
  kardexFilters.desde = '';
  kardexFilters.hasta = '';
  kardexFilters.tipo = null;
  await applyKardexFilters();
}

const unconfiguredProducts = computed(() =>
  app.products.filter((p) => p.isActive && getStockStatus(p) === 'sin_configurar'),
);

function hasActiveReplenishment(productId: string) {
  return app.replenishments.some(
    (r) =>
      r.items.some((item) => item.productId === productId) &&
      ['pendiente_aprobacion', 'enviada', 'en_transito'].includes(r.status),
  );
}

function criticalStatusLabel(product: Product) {
  if (hasActiveReplenishment(product.id)) return 'En tránsito';
  return `Faltan ${Math.max(0, product.reorderPoint - product.stock)} u.`;
}

function criticalStatusSeverity(product: Product): Severity {
  if (hasActiveReplenishment(product.id)) return 'info';
  return product.stock < product.reorderPoint / 2 ? 'danger' : 'warn';
}

const filteredProducts = computed(() => {
  const term = search.value.toLowerCase();
  return app.products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term);
    const matchesCategory = categoryFilter.value === 'all' || p.category === categoryFilter.value;
    return matchesSearch && matchesCategory;
  });
});

const filteredSuppliers = computed(() => {
  const term = supplierSearch.value.toLowerCase();
  return app.suppliers.filter(
    (s) =>
      s.name.toLowerCase().includes(term) ||
      s.ruc.includes(supplierSearch.value) ||
      s.email.toLowerCase().includes(term),
  );
});

const productOptions = computed(() =>
  app.products.map((p) => ({ label: `${p.name} (Stock: ${p.stock})`, value: p.id })),
);

const selectedSupplier = computed(() =>
  app.suppliers.find((s) => s.id === replenishSupplierId.value),
);

const replenishTotal = computed(() =>
  Object.entries(replenishItems.value).reduce((sum, [pid, qty]) => {
    const product = app.products.find((p) => p.id === pid);
    return sum + (product ? qty * product.price : /* v8 ignore next */ 0);
  }, 0),
);

function openMovement() {
  movementError.value = '';
  showForm.value = true;
}

function submitMovement() {
  movementError.value = '';
  if (!movementForm.productId || movementForm.quantity < 1) return;

  const product = app.products.find((p) => p.id === movementForm.productId);
  if (!product) return;

  if (movementForm.type === 'salida' && movementForm.quantity > product.stock) {
    movementError.value = `Stock insuficiente. Disponible: ${product.stock} unidades.`;
    return;
  }
  if (movementForm.type === 'ajuste' && !movementForm.justification.trim()) {
    movementError.value = 'La justificación es obligatoria para ajustes de inventario.';
    return;
  }

  const result = addMovement({
    date: new Date().toISOString().split('T')[0],
    productId: product.id,
    productName: product.name,
    type: movementForm.type,
    quantity: movementForm.quantity,
    responsible: movementForm.responsible || app.profile?.full_name || 'Usuario actual',
    note: movementForm.note,
    justification: movementForm.justification,
    comprobante: movementForm.comprobante,
  });

  /* v8 ignore start */
  if (!result.success) {
    movementError.value = result.error || 'Error al registrar movimiento.';
    return;
  }
  /* v8 ignore stop */

  showForm.value = false;
  movementForm.productId = '';
  movementForm.type = 'entrada';
  movementForm.quantity = 1;
  movementForm.responsible = '';
  movementForm.note = '';
  movementForm.justification = '';
  movementForm.comprobante = '';
}

function openReplenish() {
  replenishError.value = '';
  replenishResult.value = '';
  showReplenish.value = true;
}

function openReplenishFromAlert() {
  const initial: Record<string, number> = {};
  criticalProducts.value.forEach((p) => {
    initial[p.id] = Math.max(0, p.reorderPoint - p.stock + p.minStock);
  });
  replenishItems.value = initial;
  replenishError.value = '';
  replenishResult.value = '';
  showReplenish.value = true;
}

function setReplenishQty(pid: string, value: number | null) {
  replenishItems.value = {
    ...replenishItems.value,
    [pid]: Math.max(0, value ?? 0),
  };
}

function generateReplenishment() {
  replenishError.value = '';

  const items = Object.entries(replenishItems.value)
    .filter(([, qty]) => qty > 0)
    .map(([pid, qty]) => {
      const product = app.products.find((pr) => pr.id === pid);
      return {
        productId: pid,
        /* v8 ignore next */
        productName: product?.name ?? '',
        quantity: qty,
        /* v8 ignore next */
        price: product?.price ?? 0,
      };
    });

  if (items.length === 0) return;
  if (!selectedSupplier.value) {
    replenishError.value = 'Selecciona un proveedor.';
    return;
  }

  const supplierName = selectedSupplier.value.name;
  const result = createReplenishment(items, supplierName, replenishNote.value);
  const total = items.reduce((sum, item) => sum + item.quantity * item.price, 0).toFixed(2);

  if (result.requiresApproval) {
    replenishResult.value = `Solicitud de ${total} creada. Supera el umbral de ${app.config.approvalThreshold} - requiere aprobación del Gerente.`;
  } else {
    replenishResult.value = `Solicitud de ${total} enviada por correo al proveedor ${supplierName}.`;
  }

  replenishItems.value = {};
  replenishSupplierId.value = '';
  replenishNote.value = '';
  window.setTimeout(() => {
    replenishResult.value = '';
    showReplenish.value = false;
  }, 4000);
}

function openReorder(product: Product) {
  reorderProduct.value = product;
  reorderQty.value = Math.max(0, product.reorderPoint - product.stock + product.minStock);
  showReorder.value = true;
}

function applyReorder(quantity: number) {
  /* v8 ignore next 2 */
  if (!reorderProduct.value) return;
  updateProduct(reorderProduct.value.id, { reorderPoint: quantity });
  showReorder.value = false;
  reorderProduct.value = null;
}

function openSupplierForm(supplier?: Supplier) {
  supplierError.value = '';
  if (supplier) {
    editingSupplier.value = supplier;
    Object.assign(supplierForm, {
      name: supplier.name,
      ruc: supplier.ruc,
      address: supplier.address,
      email: supplier.email,
      phone: supplier.phone,
    });
  } else {
    editingSupplier.value = null;
    Object.assign(supplierForm, { name: '', ruc: '', address: '', email: '', phone: '' });
  }
  showSupplierForm.value = true;
}

function submitSupplier() {
  supplierError.value = '';
  if (!supplierForm.name.trim() || !supplierForm.ruc.trim()) {
    supplierError.value = 'Nombre y RUC son obligatorios.';
    return;
  }

  if (editingSupplier.value) {
    updateSupplier(editingSupplier.value.id, { ...supplierForm });
  } else {
    addSupplier({ ...supplierForm });
  }

  showSupplierForm.value = false;
}

function handleDeleteSupplier(id: string) {
  deleteSupplier(id);
  if (replenishSupplierId.value === id) replenishSupplierId.value = '';
}

function stockSeverity(product: Product): Severity {
  const status = getStockStatus(product);
  if (status === 'critico') return 'danger';
  if (status === 'sin_configurar') return 'secondary';
  return 'success';
}

function stockLabel(product: Product) {
  const status = getStockStatus(product);
  if (status === 'critico') return 'Crítico';
  if (status === 'sin_configurar') return 'Sin configurar';
  return 'Normal';
}

function abcSeverity(abc: ABCClass): Severity {
  if (abc === 'A') return 'info';
  if (abc === 'B') return 'warn';
  return 'secondary';
}

function movementSeverity(type: MovementType): Severity {
  if (type === 'entrada') return 'success';
  if (type === 'salida') return 'danger';
  return 'warn';
}

function movementLabel(type: MovementType) {
  if (type === 'entrada') return 'Entrada';
  if (type === 'salida') return 'Salida';
  return 'Ajuste';
}

function movementIcon(type: MovementType) {
  if (type === 'entrada') return 'pi-arrow-up';
  if (type === 'salida') return 'pi-arrow-down';
  return 'pi-sliders-h';
}

function replenishmentSeverity(status: ReplenishmentStatus): Severity {
  if (status === 'pendiente_aprobacion') return 'warn';
  if (status === 'enviada') return 'info';
  if (status === 'en_transito') return 'info';
  return 'success';
}

function replenishmentLabel(status: ReplenishmentStatus) {
  if (status === 'pendiente_aprobacion') return 'Pendiente aprobación';
  if (status === 'enviada') return 'Enviada al proveedor';
  if (status === 'en_transito') return 'En tránsito';
  return 'Recibida';
}

function replenishmentIcon(status: ReplenishmentStatus) {
  if (status === 'pendiente_aprobacion') return 'pi-clock';
  if (status === 'enviada') return 'pi-envelope';
  if (status === 'en_transito') return 'pi-truck';
  return 'pi-check';
}

function movementDetail(movement: KardexMovement) {
  return movement.note || movement.justification || '-';
}
</script>

<style scoped>
.critical-card {
  overflow: hidden;
  border-left: 4px solid var(--red-500);
}

.critical-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--red-100);
  background: var(--red-50);
  flex-wrap: wrap;
}

.critical-title {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--red-700);
}

.critical-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1.25rem;
  border-top: 1px solid var(--frost-100);
  flex-wrap: wrap;
}

.critical-row:first-child {
  border-top: 0;
}

.critical-main {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.critical-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--frost-800);
}

.critical-sub {
  font-size: 0.72rem;
  color: var(--frost-400);
}

.critical-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.critical-count {
  font-size: 0.85rem;
}

.critical-label {
  font-size: 0.7rem;
  color: var(--frost-400);
}

.list-row {
  padding: 1rem 1.25rem;
  border-top: 1px solid var(--frost-100);
}

.list-row:first-child {
  border-top: 0;
}

.list-row-grid {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
}

.list-row-main {
  min-width: 0;
  flex: 1;
}

.list-row-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.25rem;
}

.list-row-id {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--frost-700);
}

.list-row-meta {
  font-size: 0.72rem;
  color: var(--frost-400);
  margin-bottom: 0.35rem;
}

.list-row-total {
  margin-top: 0.35rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--ice-600);
}

.list-row-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
  flex-shrink: 0;
}

.table-toolbar {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--frost-200);
}

.table-toolbar-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.table-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.search-input {
  width: 15rem;
  max-width: 100%;
}

.category-select {
  width: 9rem;
}

.data-table-wrap {
  overflow-x: auto;
}

.table-sku {
  font-weight: 500;
  color: var(--frost-600);
}

.table-name {
  font-weight: 500;
  color: var(--frost-700);
}

.table-money {
  font-weight: 500;
  color: var(--frost-600);
}

.table-strong {
  font-weight: 600;
  color: var(--frost-700);
}

.table-note {
  color: var(--frost-400);
}

.type-buttons {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.type-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 0.75rem 0.5rem;
  border: 2px solid var(--frost-200);
  border-radius: var(--radius-md);
  background: #fff;
  color: var(--frost-500);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.type-button:hover {
  border-color: var(--frost-300);
}

.type-button.entrada.active {
  border-color: #10b981;
  background: var(--emerald-50);
  color: var(--emerald-700);
}

.type-button.salida.active {
  border-color: var(--red-500);
  background: var(--red-50);
  color: var(--red-700);
}

.type-button.ajuste.active {
  border-color: var(--amber-500);
  background: var(--amber-50);
  color: var(--amber-700);
}

.supplier-box {
  margin-top: 0.5rem;
  padding: 0.75rem;
  border: 1px solid var(--frost-200);
  border-radius: var(--radius-md);
  background: var(--frost-50);
}

.supplier-line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: var(--frost-500);
}

.supplier-line + .supplier-line {
  margin-top: 0.25rem;
}

.supplier-line i {
  color: var(--frost-400);
}

.supplier-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  border-top: 1px solid var(--frost-100);
}

.supplier-row:first-child {
  border-top: 0;
}

.supplier-info {
  min-width: 0;
  flex: 1;
}

.supplier-name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--frost-700);
}

.supplier-name i {
  color: var(--frost-400);
}

.supplier-actions {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.supplier-actions :deep(.p-button) {
  width: 2rem;
  height: 2rem;
}

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.dialog-notes {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  padding-top: 0.75rem;
  border-top: 1px solid var(--frost-100);
  font-size: 0.82rem;
  color: var(--frost-500);
}

.dialog-notes strong {
  color: var(--frost-700);
}

.dialog-total {
  font-weight: 700;
  color: var(--ice-600);
}

.qty-list {
  max-height: 15rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.qty-list .item-row {
  padding: 0.6rem;
}

.qty-list :deep(.p-inputnumber-input) {
  width: 4rem;
  padding: 0.35rem;
  text-align: center;
}

.kardex-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--frost-100);
}

.kardex-filters > :deep(.p-inputtext) {
  min-width: 0;
  width: 11rem;
}

.kardex-filters > :deep(.kardex-type-select) {
  width: 12rem;
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (min-width: 640px) {
  .table-toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}
</style>
