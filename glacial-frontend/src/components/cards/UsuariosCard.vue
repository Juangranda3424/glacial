<template>
  <div class="card">
    <div class="card-header">
      <i class="pi pi-users"></i>
      <h3 class="card-title">Gesti?n de usuarios</h3>
      <Button size="small" style="margin-left:auto" @click="openCreate">
        <i class="pi pi-plus"></i>
        <span>Nuevo usuario</span>
      </Button>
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
      <Message v-if="actionError" severity="error" :closable="false" style="margin: 1rem 1.25rem 0;">
        {{ actionError }}
      </Message>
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
          <Button
            size="small"
            :severity="user.active ? 'danger' : 'success'"
            outlined
            :loading="busyUserId === user.id"
            @click="toggleUserActive(user)"
          >
            <span>{{ user.active ? 'Desactivar' : 'Activar' }}</span>
          </Button>
        </div>
      </div>
    </div>

    <Dialog
      v-model:visible="showCreate"
      modal
      header="Registrar usuario"
      :style="{ width: 'min(34rem, 95vw)' }"
    >
      <form class="dialog-form" @submit.prevent="submitCreate">
        <Message v-if="formError" severity="error" :closable="false">{{ formError }}</Message>
        <Message v-if="formSuccess" severity="success" :closable="false">{{ formSuccess }}</Message>

        <div class="form-grid">
          <div>
            <label class="field-label" for="u-nombres">Nombres</label>
            <InputText id="u-nombres" v-model="form.nombres" class="w-full" required />
          </div>
          <div>
            <label class="field-label" for="u-apellidos">Apellidos</label>
            <InputText id="u-apellidos" v-model="form.apellidos" class="w-full" required />
          </div>
        </div>

        <div class="form-grid">
          <div>
            <label class="field-label" for="u-identificacion">C?dula/RUC</label>
            <InputText id="u-identificacion" v-model="form.identificacion" class="w-full" minlength="5" maxlength="20" required />
          </div>
          <div>
            <label class="field-label" for="u-correo">Correo</label>
            <InputText id="u-correo" v-model="form.correo" type="email" class="w-full" required />
          </div>
        </div>

        <div class="form-grid">
          <div>
            <label class="field-label" for="u-username">Usuario</label>
            <InputText id="u-username" v-model="form.username" class="w-full" minlength="3" maxlength="50" required />
          </div>
          <div>
            <label class="field-label" for="u-password">Contrase?a inicial</label>
            <Password id="u-password" v-model="form.password" :feedback="false" toggle-mask class="w-full" input-class="w-full" :minlength="8" required />
          </div>
        </div>

        <div>
          <label class="field-label" for="u-rol">Rol</label>
          <Select
            id="u-rol"
            v-model="form.roleId"
            :options="roles"
            option-label="nombre"
            option-value="id_rol"
            placeholder="Selecciona un rol"
            class="w-full"
            required
          />
        </div>
      </form>

      <template #footer>
        <Button severity="secondary" outlined @click="showCreate = false"><span>Cancelar</span></Button>
        <Button :loading="saving" @click="submitCreate">
          <i class="pi pi-check"></i>
          <span>Crear usuario</span>
        </Button>
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Password from 'primevue/password';
import Select from 'primevue/select';
import Tag from 'primevue/tag';
import { apiErrorMessage, authApi } from '@/lib/api';
import type { RoleDto, UserDto } from '@/lib/api';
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
const roles = ref<RoleDto[]>([]);
const loading = ref(true);
const saving = ref(false);
const busyUserId = ref('');
const error = ref('');
const actionError = ref('');
const formError = ref('');
const formSuccess = ref('');
const showCreate = ref(false);

const form = reactive({
  nombres: '',
  apellidos: '',
  identificacion: '',
  correo: '',
  username: '',
  password: '',
  roleId: '',
});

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

async function loadUsers() {
  loading.value = true;
  error.value = '';
  try {
    const page = await authApi.listUsers();
    rows.value = buildRows(page.data);
  } catch (err) {
    console.warn('[glacial] No se pudo cargar la lista de usuarios', err);
    error.value = 'No se pudo cargar la lista de usuarios.';
  } finally {
    loading.value = false;
  }
}

async function toggleUserActive(user: UserRow) {
  actionError.value = '';
  busyUserId.value = user.id;
  try {
    await authApi.updateUser(user.id, { estado: !user.active });
    await loadUsers();
  } catch (err) {
    actionError.value = apiErrorMessage(err, 'No se pudo actualizar el estado del usuario.');
  } finally {
    busyUserId.value = '';
  }
}

async function loadRoles() {
  try {
    roles.value = (await authApi.listRoles()).filter((r) => r.estado);
  } catch (err) {
    console.warn('[glacial] No se pudieron cargar los roles', err);
  }
}

function resetForm() {
  form.nombres = '';
  form.apellidos = '';
  form.identificacion = '';
  form.correo = '';
  form.username = '';
  form.password = '';
  form.roleId = '';
  formError.value = '';
  formSuccess.value = '';
}

function openCreate() {
  resetForm();
  showCreate.value = true;
  if (roles.value.length === 0) void loadRoles();
}

async function submitCreate() {
  formError.value = '';
  formSuccess.value = '';

  if (!form.roleId) {
    formError.value = 'Selecciona un rol.';
    return;
  }

  saving.value = true;
  try {
    await authApi.createUser({
      username: form.username.trim(),
      password: form.password,
      roleId: form.roleId,
      person: {
        identificacion: form.identificacion.trim(),
        nombres: form.nombres.trim(),
        apellidos: form.apellidos.trim(),
        correo: form.correo.trim().toLowerCase(),
      },
    });
    formSuccess.value = 'Usuario creado correctamente.';
    await loadUsers();
    window.setTimeout(() => {
      showCreate.value = false;
      formSuccess.value = '';
    }, 800);
  } catch (err) {
    formError.value = apiErrorMessage(err, 'No se pudo crear el usuario.');
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  await Promise.allSettled([loadUsers(), loadRoles()]);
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

.dialog-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
}

@media (min-width: 640px) {
  .form-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
