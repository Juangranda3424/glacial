<script setup lang="ts">
import { computed, ref } from 'vue';
import Button from 'primevue/button';
import ProgressSpinner from 'primevue/progressspinner';
import Toast from 'primevue/toast';
import AppLogo from '@/components/AppLogo.vue';
import UserMenu from '@/components/UserMenu.vue';
import AuthView from '@/views/AuthView.vue';
import BodegueroView from '@/views/BodegueroView.vue';
import VendedorView from '@/views/VendedorView.vue';
import GerenteView from '@/views/GerenteView.vue';
import ClienteView from '@/views/ClienteView.vue';
import NotificationsView from '@/views/NotificationsView.vue';
import { app, role, unreadNotifications } from '@/stores/app';
import type { Role } from '@/types';

type ViewKey = 'dashboard' | 'notifications';

interface NavItem {
  key: ViewKey;
  label: string;
  icon: string;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Operación', icon: 'pi-th-large', roles: ['bodeguero', 'vendedor', 'gerente', 'cliente'] },
  { key: 'notifications', label: 'Notificaciones', icon: 'pi-bell', roles: ['bodeguero', 'vendedor', 'gerente', 'cliente'] },
];

const mobileNavOpen = ref(false);
const activeView = ref<ViewKey>('dashboard');

const visibleNav = computed(() => NAV_ITEMS.filter((n) => n.roles.includes(role.value)));

const currentView = computed<ViewKey>(() => {
  const isVisible = visibleNav.value.some((n) => n.key === activeView.value);
  return isVisible ? activeView.value : (visibleNav.value[0]?.key ?? 'dashboard');
});

const currentComponent = computed(() => {
  if (currentView.value === 'notifications') return NotificationsView;
  switch (role.value) {
    case 'bodeguero':
      return BodegueroView;
    case 'vendedor':
      return VendedorView;
    case 'gerente':
      return GerenteView;
    case 'cliente':
    default:
      return ClienteView;
  }
});

function handleNavigate(key: ViewKey) {
  activeView.value = key;
  mobileNavOpen.value = false;
}

function notificationCountLabel() {
  return unreadNotifications.value > 9 ? '9+' : unreadNotifications.value;
}
</script>

<template>
  <div v-if="!app.authReady" class="boot-screen">
    <ProgressSpinner style="width: 2.5rem; height: 2.5rem" stroke-width="4" />
  </div>

  <AuthView v-else-if="!app.session" />

  <div v-else class="app-shell">
    <header class="app-header">
      <div class="container header-row">
        <div class="header-left">
          <div class="mobile-nav-toggle">
            <Button
              severity="secondary"
              outlined
              rounded
              :aria-label="mobileNavOpen ? 'Cerrar menú' : 'Abrir menú'"
              @click="mobileNavOpen = !mobileNavOpen"
            >
              <i :class="mobileNavOpen ? 'pi pi-times' : 'pi pi-bars'"></i>
            </Button>
          </div>
          <AppLogo />
        </div>
        <UserMenu />
      </div>

      <nav class="nav-tabs">
        <div class="container nav-tabs-inner">
          <button
            v-for="item in visibleNav"
            :key="item.key"
            class="nav-tab"
            :class="{ 'is-active': currentView === item.key }"
            @click="handleNavigate(item.key)"
          >
            <i :class="`pi ${item.icon}`"></i>
            <span>{{ item.label }}</span>
            <span v-if="item.key === 'notifications' && unreadNotifications > 0" class="nav-count">
              {{ notificationCountLabel() }}
            </span>
          </button>
        </div>
      </nav>
    </header>

    <nav v-if="mobileNavOpen" class="mobile-nav">
      <button
        v-for="item in visibleNav"
        :key="item.key"
        class="nav-tab"
        :class="{ 'is-active': currentView === item.key }"
        @click="handleNavigate(item.key)"
      >
        <i :class="`pi ${item.icon}`"></i>
        <span>{{ item.label }}</span>
        <span v-if="item.key === 'notifications' && unreadNotifications > 0" class="nav-count">
          {{ notificationCountLabel() }}
        </span>
      </button>
    </nav>

    <main class="main-content">
      <component :is="currentComponent" />
    </main>

    <footer class="app-footer">
      <p class="footer-text">
        Helados System - Sistema de Control de Inventarios y Catálogo 3D/RA | Distribuidora Don Willy
      </p>
    </footer>

    <Toast position="top-right" />
  </div>
</template>
