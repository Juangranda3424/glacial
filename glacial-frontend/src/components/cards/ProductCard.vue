<template>
  <article class="card card-hover product-card">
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
        <Button severity="secondary" outlined @click="emit('select')">
          <i class="pi pi-box"></i>
          <span>{{ product.has3DModel ? 'Ver en 3D / RA' : 'Ver detalle' }}</span>
        </Button>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import Button from 'primevue/button';
import Tag from 'primevue/tag';
import type { Product } from '@/types';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

defineProps<{
  product: Product;
}>();

const emit = defineEmits<{
  select: [];
}>();

function isLow(product: Product) {
  return product.stock <= product.reorderPoint;
}

function lowSeverity(product: Product): Severity {
  return isLow(product) ? 'danger' : 'success';
}
</script>
