<template>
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
</template>

<script setup lang="ts">
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Tag from 'primevue/tag';
import { app } from '@/stores/app';
import type { AuditLogEntry } from '@/types';

function formatDate(timestamp: string) {
  return new Date(timestamp).toLocaleString('es');
}

function auditAction(log: AuditLogEntry) {
  return log.action;
}
</script>
