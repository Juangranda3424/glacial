<template>
  <Dialog
    :visible="visible"
    modal
    :show-header="false"
    :style="{ width: 'min(64rem, 95vw)' }"
    :pt="{ root: { class: 'viewer-dialog' } }"
    @update:visible="onVisibleChange"
  >
    <div class="viewer-head">
      <div class="viewer-head-main">
        <div class="viewer-head-icon">
          <i class="pi pi-box"></i>
        </div>
        <div>
          <h3 class="viewer-title">Visor 3D / Realidad Aumentada</h3>
          <p class="viewer-subtitle">{{ product.name }}</p>
        </div>
      </div>
      <Button severity="secondary" text rounded aria-label="Cerrar visor" @click="close">
        <i class="pi pi-times"></i>
      </Button>
    </div>

    <div class="viewer-grid">
      <div class="viewer-stage">
        <template v-if="!arMode">
          <Viewer3D :color="product.color" :shape="shape" @ready="modelReady = true" />
          <div v-if="!modelReady" class="viewer-loader">
            <ProgressSpinner style="width: 2.5rem; height: 2.5rem" stroke-width="4" />
            <span>Cargando modelo 3D...</span>
          </div>
          <div class="viewer-hint">
            <div>
              <i class="pi pi-refresh"></i>
              <span>Arrastra para rotar 360°</span>
            </div>
            <div>
              <i class="pi pi-search-plus"></i>
              <span>Scroll para zoom</span>
            </div>
          </div>
        </template>

        <div v-else class="ar-mode">
          <div class="ar-rings">
            <div class="ar-pulse"></div>
            <div class="ar-icon">
              <i class="pi pi-mobile"></i>
            </div>
          </div>
          <p class="ar-text">
            Apunta tu cámara al espacio real para colocar el producto en Realidad Aumentada
          </p>
          <Button severity="secondary" outlined @click="toggleAr">
            <i class="pi pi-box"></i>
            <span>Volver a 3D</span>
          </Button>
          <p class="ar-note">Modo RA simulado (prototipo)</p>
        </div>
      </div>

      <aside class="viewer-sidebar">
        <div class="viewer-sidebar-block">
          <span class="p-tag p-tag-primary" style="background: var(--ice-100); color: var(--ice-700)">Producto</span>
          <h4 class="viewer-product-name">{{ product.name }}</h4>
          <p class="item-sub">Lote: {{ product.batch }}</p>
        </div>

        <div class="viewer-sidebar-block">
          <div class="viewer-line">
            <span>Sabor</span>
            <span>{{ product.flavor }}</span>
          </div>
          <div class="viewer-line">
            <span>Tamaño</span>
            <span>{{ product.size }}</span>
          </div>
          <div class="viewer-line">
            <span>Precio</span>
            <span class="text-ice">${{ product.price.toFixed(2) }}</span>
          </div>
          <div class="viewer-line">
            <span>Stock</span>
            <span
              class="p-tag"
              :style="{
                background: product.stock < product.minStock ? 'var(--red-100)' : 'var(--emerald-100)',
                color: product.stock < product.minStock ? 'var(--red-700)' : 'var(--emerald-700)',
              }"
            >
              {{ product.stock }} unidades
            </span>
          </div>
        </div>

        <div class="viewer-sidebar-block viewer-actions">
          <Button @click="toggleAr">
            <i class="pi pi-mobile"></i>
            <span>{{ arMode ? 'Volver a 3D' : 'Ver en RA (Espacio Real)' }}</span>
          </Button>
          <Button v-if="showAddToCart" severity="success" @click="addToCart">
            <i class="pi pi-shopping-cart"></i>
            <span>Agregar al borrador</span>
          </Button>
        </div>
      </aside>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Dialog from 'primevue/dialog';
import Button from 'primevue/button';
import ProgressSpinner from 'primevue/progressspinner';
import Viewer3D from './Viewer3D.vue';
import type { Product } from '@/types';

const props = withDefaults(
  defineProps<{
    product: Product;
    showAddToCart?: boolean;
  }>(),
  { showAddToCart: false },
);

const emit = defineEmits<{
  close: [];
  addToCart: [productId: string];
}>();

const visible = ref(true);
const arMode = ref(false);
const modelReady = ref(false);

const shape = computed<'tub' | 'cone' | 'bar'>(() => {
  if (props.product.category === 'Conos') return 'cone';
  if (props.product.category === 'Litros' || props.product.category === 'Vasos') return 'tub';
  return 'bar';
});

function onVisibleChange(value: boolean) {
  visible.value = value;
  if (!value) emit('close');
}

function close() {
  visible.value = false;
  emit('close');
}

function toggleAr() {
  arMode.value = !arMode.value;
  if (!arMode.value) modelReady.value = false;
}

function addToCart() {
  emit('addToCart', props.product.id);
  close();
}

watch(arMode, (value) => {
  if (value) modelReady.value = true;
});
</script>

<style scoped>
.viewer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid var(--frost-200);
  background: linear-gradient(90deg, var(--ice-50), var(--cream-50));
}

.viewer-head-main {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.viewer-head-icon {
  display: grid;
  width: 2.5rem;
  height: 2.5rem;
  place-items: center;
  border-radius: var(--radius-md);
  background: var(--ice-100);
  color: var(--ice-600);
  font-size: 1.15rem;
}

.viewer-title {
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--frost-800);
}

.viewer-subtitle {
  font-size: 0.85rem;
  color: var(--frost-500);
}

.viewer-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.viewer-stage {
  position: relative;
  height: 400px;
  background: linear-gradient(180deg, var(--ice-50), #fff);
}

.viewer-loader {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  color: var(--frost-500);
  font-size: 0.85rem;
  pointer-events: none;
}

.viewer-hint {
  position: absolute;
  left: 1rem;
  bottom: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.72rem;
  color: var(--frost-400);
}

.viewer-hint div {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.viewer-sidebar {
  padding: 1.25rem;
  border-left: 1px solid var(--frost-200);
  background: var(--frost-50);
}

.viewer-sidebar-block + .viewer-sidebar-block {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--frost-200);
}

.viewer-product-name {
  margin-top: 0.5rem;
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 1rem;
  font-weight: 600;
  color: var(--frost-800);
}

.viewer-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.85rem;
}

.viewer-line + .viewer-line {
  margin-top: 0.5rem;
}

.viewer-line span:first-child {
  color: var(--frost-500);
}

.viewer-line span:last-child {
  font-weight: 500;
  color: var(--frost-700);
}

.viewer-actions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.viewer-actions :deep(.p-button) {
  justify-content: center;
}

.ar-mode {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 1.5rem;
  background: linear-gradient(180deg, var(--frost-900), var(--frost-800));
  color: #fff;
}

.ar-rings {
  position: relative;
}

.ar-pulse {
  position: absolute;
  inset: -1rem;
  border: 2px solid rgba(56, 189, 248, 0.35);
  border-radius: 999px;
  animation: pulse-slow 2.4s ease-out infinite;
}

.ar-icon {
  display: grid;
  width: 5rem;
  height: 5rem;
  place-items: center;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.2);
  color: var(--ice-300);
  font-size: 2.2rem;
}

.ar-text {
  max-width: 18rem;
  text-align: center;
  font-size: 0.85rem;
  color: var(--ice-100);
}

.ar-note {
  font-size: 0.7rem;
  color: rgba(125, 211, 252, 0.65);
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (min-width: 1024px) {
  .viewer-grid {
    grid-template-columns: minmax(0, 1fr) 280px;
  }

  .viewer-stage {
    height: 500px;
  }
}

@media (max-width: 767px) {
  .viewer-head {
    padding: 0.85rem 1rem;
  }

  .viewer-sidebar {
    border-left: 0;
    border-top: 1px solid var(--frost-200);
  }
}
</style>

<style>
.viewer-dialog.p-dialog .p-dialog-header {
  padding: 0;
}

.viewer-dialog.p-dialog .p-dialog-content {
  padding: 0;
}
</style>
