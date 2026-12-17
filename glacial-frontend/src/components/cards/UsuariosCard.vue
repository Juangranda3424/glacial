<template>
  <div class="card">
    <div class="card-header">
      <i class="pi pi-users"></i>
      <h3 class="card-title">Gestión de Usuarios</h3>
    </div>

    <div v-if="loading" class="empty-state">
      <i class="pi pi-spin pi-spinner"></i>
      <p>Cargando usuarios...</p>
    </div>

    <div v-else-if="error" class="empty-state">
      <i class="pi pi-exclamation-circle"></i>
      <p>{{ error }}</p>
    </div>

    <div v-else-if="rows.length === 0" class="empty-state">
      <i class="pi pi-users"></i>
      <p>No hay usuarios registrados.</p>
    </div>

    <div v-else>
      <div v-for="user in rows" :key="user.id" class="user-row">
        <div class="user-row-main">
          <div class="user-row-avatar" :class="roleTone(user.role)">{{ user.initial }}</div>
          <div>
            <p class="user-row-name">{{ user.name }}</p>
            <p class="user-row-mail">{{ user.email }}</p>
          </div>
        </div>

        <div class="user-row-actions">
          <Tag :severity="roleSeverity(user.role)" :value="ROLE_LABELS[user.role]" />
          <Tag
            :severity="user.active ? 'success' : 'danger'"
            :value="user.active ? 'Activo' : 'Inactivo'"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import Tag from 'primevue/tag';
import { authApi } from '@/lib/api';
import type { UserDto } from '@/lib/api';
import { mapProfile } from '@/stores/app';
import { ROLE_LABELS } from '@/types';
import type { Role } from '@/types';

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  initial: string;
}

const rows = ref<UserRow[]>([]);
const loading = ref(true);
const error = ref('');

function roleTone(role: Role) {
  if (role === 'gerente') return 'tone-ice';
  if (role === 'bodeguero') return 'tone-amber';
  if (role === 'vendedor') return 'tone-emerald';
  return 'tone-frost';
}

function roleSeverity(role: Role): Severity {
  if (role === 'gerente') return 'info';
  if (role === 'bodeguero') return 'warn';
  if (role === 'vendedor') return 'success';
  return 'secondary';
}

function buildRows(users: UserDto[]): UserRow[] {
  return users.map((user) => {
    const profile = mapProfile(user);
    return {
      id: profile.id,
      name: profile.full_name,
      email: profile.email,
      role: profile.role,
      active: profile.is_active,
      initial: (profile.full_name || profile.email).charAt(0).toUpperCase(),
    };
  });
}

onMounted(async () => {
  try {
    const page = await authApi.listUsers();
    rows.value = buildRows(page.data);
  } catch (err) {
    console.warn('[glacial] No se pudo cargar la lista de usuarios', err);
    error.value = 'No se pudo cargar la lista de usuarios.';
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.user-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem;
  border-top: 1px solid var(--frost-100);
  flex-wrap: wrap;
}

.user-row:first-child {
  border-top: 0;
}

.user-row-main {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.user-row-avatar {
  display: grid;
  width: 2.5rem;
  height: 2.5rem;
  place-items: center;
  border-radius: var(--radius-md);
  font-weight: 700;
}

.user-row-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--frost-700);
}

.user-row-mail {
  font-size: 0.72rem;
  color: var(--frost-400);
}

.user-row-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
</style>
