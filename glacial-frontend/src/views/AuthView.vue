<template>
  <main class="auth-page">
    <div class="auth-grid">
      <section class="auth-hero">
        <div class="auth-brand">
          <div class="auth-brand-mark">
            <i class="pi pi-snowflake"></i>
          </div>
          <div>
            <p class="auth-brand-title">Helados System</p>
            <p class="auth-brand-sub">Distribuidora Don Willy</p>
          </div>
        </div>

        <p class="auth-kicker">Control comercial inteligente</p>
        <h1 class="auth-hero-title">Todo el frío de tu operación, bajo control.</h1>
        <p class="auth-hero-text">
          Inventario, pedidos, recompra y decisiones estratégicas en un solo espacio, con una
          experiencia distinta para cada rol.
        </p>

        <div class="auth-features">
          <div v-for="item in FEATURES" :key="item" class="auth-feature">{{ item }}</div>
        </div>
      </section>

      <section class="auth-card">
        <div class="auth-mobile-brand">
          <div class="auth-mobile-mark">
            <i class="pi pi-snowflake"></i>
          </div>
          <div>
            <p class="auth-brand-title">Helados System</p>
            <p class="auth-brand-sub">Distribuidora Don Willy</p>
          </div>
        </div>

        <div class="auth-card-head">
          <p class="auth-eyebrow">Acceso seguro</p>
          <h2 class="auth-title">
            {{ mode === 'login' ? 'Bienvenido de vuelta' : 'Crea tu cuenta' }}
          </h2>
          <p class="auth-copy">
            {{
              mode === 'login'
                ? 'Ingresa para continuar con tu operación.'
                : 'Las cuentas nuevas comienzan como Cliente.'
            }}
          </p>
        </div>

        <form class="auth-form" @submit.prevent="handleSubmit">
          <div v-if="mode === 'signup'">
            <label class="field-label" for="auth-name">Nombre completo</label>
            <IconField>
              <InputIcon class="pi pi-user" />
              <InputText
                id="auth-name"
                v-model="fullName"
                placeholder="Ej. Ana Torres"
                autocomplete="name"
                required
              />
            </IconField>
          </div>

          <div v-if="mode === 'signup'">
            <label class="field-label" for="auth-identification">Identificación</label>
            <IconField>
              <InputIcon class="pi pi-id-card" />
              <InputText
                id="auth-identification"
                v-model="identification"
                placeholder="Ej. 1712345678"
                autocomplete="off"
                :minlength="5"
                maxlength="20"
                required
              />
            </IconField>
          </div>

          <div>
            <label class="field-label" for="auth-email">Correo electrónico</label>
            <IconField>
              <InputIcon class="pi pi-envelope" />
              <InputText
                id="auth-email"
                v-model="email"
                type="email"
                placeholder="nombre@empresa.com"
                autocomplete="email"
                required
              />
            </IconField>
          </div>

          <div>
            <label class="field-label" for="auth-password">Contraseña</label>
            <IconField>
              <InputIcon class="pi pi-lock" />
              <Password
                id="auth-password"
                v-model="password"
                :feedback="false"
                toggle-mask
                placeholder="Mínimo 8 caracteres"
                :input-style="{ width: '100%' }"
                :minlength="8"
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                required
              />
            </IconField>
          </div>

          <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

          <Message v-if="message" severity="info" :closable="false">
            <span class="inline-spinner" style="margin-right: 0.5rem"></span>{{ message }}
          </Message>

          <div class="auth-actions">
            <Button type="submit" :loading="loading" :disabled="loading">
              <span>{{ loading ? 'Procesando...' : mode === 'login' ? 'Ingresar al sistema' : 'Crear cuenta' }}</span>
              <i class="pi pi-arrow-right"></i>
            </Button>
          </div>
        </form>

        <div v-if="mode === 'login'" class="mt-4">
          <div class="divider">
            <span>Acceso rápido demo</span>
          </div>

          <div class="quick-grid mt-3">
            <Button
              v-for="qa in QUICK_ACCESS"
              :key="qa.role"
              severity="secondary"
              outlined
              class="quick-button"
              :disabled="loading"
              @click="quickAccess(qa.email)"
            >
              <span class="quick-icon" :class="qa.tone">
                <i class="pi pi-bolt"></i>
              </span>
              <span>{{ qa.label }}</span>
            </Button>
          </div>
        </div>

        <button type="button" class="auth-switch" @click="switchMode">
          {{
            mode === 'login'
              ? '¿Aún no tienes una cuenta? Regístrate'
              : 'Ya tengo una cuenta. Iniciar sesión'
          }}
        </button>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Password from 'primevue/password';
import IconField from 'primevue/iconfield';
import InputIcon from 'primevue/inputicon';
import Message from 'primevue/message';
import { signIn, signUp } from '@/stores/app';
import { ROLE_LABELS } from '@/types';
import type { Role } from '@/types';

interface QuickAccess {
  role: Role;
  name: string;
  email: string;
  label: string;
  tone: 'ice' | 'emerald' | 'amber' | 'frost';
}

const QUICK_ACCESS: QuickAccess[] = [
  { role: 'gerente', name: 'Marta Rivas', email: 'gerente@helados.test', label: ROLE_LABELS.gerente, tone: 'ice' },
  { role: 'bodeguero', name: 'Carlos Bodega', email: 'bodeguero@helados.test', label: ROLE_LABELS.bodeguero, tone: 'emerald' },
  { role: 'vendedor', name: 'Ana Torres', email: 'vendedor@helados.test', label: ROLE_LABELS.vendedor, tone: 'amber' },
  { role: 'cliente', name: 'Pedro León', email: 'cliente@helados.test', label: ROLE_LABELS.cliente, tone: 'frost' },
];

const FEATURES = ['Inventario vivo', 'Alertas preventivas', 'Catálogo 3D / RA'];
const DEMO_PASSWORD = 'Helados2026!';
const DEMO_MAP = new Map(QUICK_ACCESS.map((q) => [q.email, q]));

const mode = ref<'login' | 'signup'>('login');
const fullName = ref('');
const email = ref('');
const identification = ref('');
const password = ref('');
const error = ref('');
const message = ref('');
const loading = ref(false);

async function handleSubmit() {
  error.value = '';
  message.value = '';

  if (mode.value === 'signup' && identification.value.trim().length < 5) {
    error.value = 'La identificación debe tener al menos 5 caracteres.';
    return;
  }
  if (password.value.length < 8) {
    error.value = 'La contraseña debe tener al menos 8 caracteres.';
    return;
  }

  loading.value = true;
  const result =
    mode.value === 'login'
      ? await signIn(email.value, password.value)
      : await signUp(fullName.value, email.value, password.value, identification.value);
  loading.value = false;

  if (result.error) error.value = result.error;
  if (result.message) message.value = result.message;
}

async function quickAccess(roleEmail: string) {
  const demo = DEMO_MAP.get(roleEmail);
  if (!demo) return;
  error.value = '';
  message.value = 'Ingresando con el usuario demo...';
  loading.value = true;

  const result = await signIn(roleEmail, DEMO_PASSWORD);

  loading.value = false;
  message.value = '';
  if (result.error) {
    error.value = `No se pudo ingresar como ${demo.label}. El usuario demo (${roleEmail}) debe existir en la base de datos con la contraseña ${DEMO_PASSWORD}.`;
  }
}

function switchMode() {
  mode.value = mode.value === 'login' ? 'signup' : 'login';
  error.value = '';
  message.value = '';
}
</script>
