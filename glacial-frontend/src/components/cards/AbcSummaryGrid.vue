<template>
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
        {{ classA.reduce((sum, p) => sum + p.unidades_vendidas, 0) }} unidades vendidas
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
        {{ classB.reduce((sum, p) => sum + p.unidades_vendidas, 0) }} unidades vendidas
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
        {{ classC.reduce((sum, p) => sum + p.unidades_vendidas, 0) }} unidades vendidas
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
interface ABCProduct {
  id_producto: string;
  codigo_sku: string;
  nombre: string;
  unidades_vendidas: number;
  participacion_porcentaje: number;
  clasificacion: string;
}

defineProps<{
  classA: ABCProduct[];
  classB: ABCProduct[];
  classC: ABCProduct[];
}>();
</script>

<style scoped>
.abc-summary-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: minmax(0, 1fr);
}

.abc-summary {
  padding: 1.25rem;
  border-left: 4px solid var(--ice-500);
}

.abc-summary.b {
  border-left-color: var(--amber-400);
}

.abc-summary.c {
  border-left-color: var(--frost-300);
}

.abc-summary-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.abc-summary-icon {
  display: grid;
  width: 2rem;
  height: 2rem;
  place-items: center;
  border-radius: var(--radius-sm);
  font-size: 0.9rem;
}

.abc-summary-value {
  font-size: 1.9rem;
  font-weight: 700;
  line-height: 1.1;
}

.abc-summary-note {
  font-size: 0.85rem;
  color: var(--frost-400);
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (min-width: 640px) {
  .abc-summary-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
