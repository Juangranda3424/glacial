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

<style scoped>
.product-card {
  position: relative;
  overflow: hidden;
}

.product-media {
  position: relative;
  height: 12rem;
  overflow: hidden;
  background: var(--frost-100);
}

.product-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.product-card:hover .product-media img {
  transform: scale(1.05);
}

.product-flag {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
}

.product-size {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
}

.product-photo-flag {
  position: absolute;
  right: 0.75rem;
  bottom: 0.75rem;
}

.product-info {
  padding: 1rem;
}

.product-name {
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--frost-800);
}

.product-sub {
  margin-top: 0.15rem;
  font-size: 0.72rem;
  color: var(--frost-400);
}

.product-prices {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.price-label {
  font-size: 0.7rem;
  color: var(--frost-400);
}

.price-value {
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--ice-600);
}

.stock-value {
  font-size: 0.85rem;
  font-weight: 600;
}

.product-action {
  margin-top: 1rem;
}

.product-action :deep(.p-button) {
  width: 100%;
  justify-content: center;
}
</style>
