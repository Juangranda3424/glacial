<template>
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
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Tag from 'primevue/tag';
import ToggleSwitch from 'primevue/toggleswitch';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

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
</script>
