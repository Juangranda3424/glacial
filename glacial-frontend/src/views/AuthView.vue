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

const FEATURES = ['Inventario vivo', 'Alertas preventivas', 'Catálogo 3D / RA'];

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

function switchMode() {
  mode.value = mode.value === 'login' ? 'signup' : 'login';
  error.value = '';
  message.value = '';
}
</script>

<style scoped>
.auth-page {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding: 2rem 1.25rem;
  background: linear-gradient(135deg, var(--frost-900) 0%, var(--ice-900) 55%, var(--ice-700) 100%);
}

.auth-grid {
  display: grid;
  width: 100%;
  max-width: 72rem;
  min-height: calc(100vh - 4rem);
  margin: 0 auto;
  align-items: center;
  gap: 2.5rem;
}

.auth-hero {
  display: none;
  color: #fff;
}

.auth-brand {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  margin-bottom: 2rem;
}

.auth-brand-mark {
  display: grid;
  width: 3rem;
  height: 3rem;
  place-items: center;
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.25);
  font-size: 1.3rem;
}

.auth-brand-title {
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
}

.auth-brand-sub {
  font-size: 0.85rem;
  color: var(--ice-100);
}

.auth-kicker {
  margin-bottom: 1.1rem;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--ice-200);
}

.auth-hero-title {
  max-width: 42rem;
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 3rem;
  font-weight: 700;
  line-height: 1.15;
}

.auth-hero-text {
  max-width: 34rem;
  margin-top: 1.5rem;
  font-size: 1.05rem;
  line-height: 1.8;
  color: var(--ice-100);
}

.auth-features {
  display: grid;
  max-width: 34rem;
  margin-top: 2.5rem;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
}

.auth-feature {
  padding: 1rem;
  border-radius: var(--radius-lg);
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.1);
  font-size: 0.85rem;
  color: var(--ice-50);
  backdrop-filter: blur(6px);
}

.auth-card {
  width: 100%;
  max-width: 28rem;
  margin: 0 auto;
  padding: 2rem;
  border-radius: 24px;
  background: #fff;
  box-shadow: 0 30px 70px -24px rgba(2, 6, 23, 0.75);
}

.auth-mobile-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 2rem;
}

.auth-mobile-mark {
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  place-items: center;
  border-radius: var(--radius-md);
  background: var(--ice-100);
  color: var(--ice-600);
  font-size: 1.2rem;
}

.auth-card-head {
  margin-bottom: 2rem;
}

.auth-eyebrow {
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--ice-600);
}

.auth-title {
  margin-top: 0.5rem;
  font-family: 'Poppins', 'Inter', sans-serif;
  font-size: 1.9rem;
  font-weight: 700;
  color: var(--frost-900);
}

.auth-copy {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--frost-500);
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.field-label {
  display: block;
  margin-bottom: 0.4rem;
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--frost-700);
}

.auth-switch {
  width: 100%;
  margin-top: 1.5rem;
  border: 0;
  background: none;
  color: var(--ice-700);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
}

.auth-switch:hover {
  color: var(--ice-900);
}

.auth-actions :deep(.p-button) {
  width: 100%;
  justify-content: center;
  padding: 0.8rem 1rem;
}

.inline-spinner {
  display: inline-block;
  width: 0.8rem;
  height: 0.8rem;
  border: 2px solid var(--ice-300);
  border-top-color: transparent;
  border-radius: 999px;
  animation: spin 0.8s linear infinite;
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (min-width: 640px) {
  .auth-grid {
    padding: 1rem;
  }
}

@media (min-width: 1024px) {
  .auth-grid {
    grid-template-columns: 1.05fr 0.95fr;
    gap: 4rem;
  }

  .auth-hero {
    display: block;
  }

  .auth-mobile-brand {
    display: none;
  }
}

@media (max-width: 767px) {
  .auth-hero-title {
    font-size: 2.2rem;
  }
}
</style>
