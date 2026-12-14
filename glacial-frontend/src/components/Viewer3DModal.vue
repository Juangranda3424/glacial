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
