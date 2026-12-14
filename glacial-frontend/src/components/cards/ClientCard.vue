<template>
  <div class="card card-hover client-card">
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
            <span v-if="client.status === 'urgente' && client.purchaseCount === 1" class="text-ice">
              (Cliente nuevo - 14 días)
            </span>
          </p>
        </div>
      </div>

      <div class="client-actions">
        <div class="fea-block">
          <p class="fea-label">FEA</p>
          <p
            class="fea-value"
            :class="{
              'text-red': client.status === 'urgente',
              'text-amber': client.status === 'proximo',
            }"
          >
            {{ client.estimatedStockOutDate }}
          </p>
        </div>

        <Tag :severity="clientSeverity(client.status)">
          <i :class="`pi ${clientIcon(client.status)}`"></i>
          <span>
            {{ clientLabel(client.status) }}
            <template v-if="client.status !== 'normal'">
              ({{ daysToStockOut(client) }}d)
            </template>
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
            @click="emit('remind')"
          >
            <i class="pi pi-bell"></i>
          </Button>
          <Button size="small" @click="emit('build')">
            <i class="pi pi-shopping-cart"></i>
            <span>Crear Borrador</span>
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from 'primevue/button';
import Tag from 'primevue/tag';
import type { Client } from '@/types';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

defineProps<{
  client: Client;
}>();

const emit = defineEmits<{
  remind: [];
  build: [];
}>();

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
</script>

<style scoped>
.client-card {
  padding: 1rem;
}

.client-row {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.client-main {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.client-avatar {
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  flex-shrink: 0;
  place-items: center;
  border-radius: var(--radius-md);
  font-size: 1.1rem;
}

.client-name {
  font-weight: 600;
  color: var(--frost-800);
}

.client-sub {
  font-size: 0.75rem;
  color: var(--frost-400);
}

.client-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.fea-block {
  text-align: right;
}

.fea-label {
  font-size: 0.7rem;
  color: var(--frost-400);
}

.fea-value {
  font-size: 0.85rem;
  font-weight: 600;
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (min-width: 640px) {
  .client-row {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}
</style>
