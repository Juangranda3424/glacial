<template>
  <div v-if="app.profile" class="user-menu">
    <Button
      class="bell-button"
      severity="secondary"
      outlined
      rounded
      aria-label="Notificaciones"
    >
      <i class="pi pi-bell"></i>
      <span v-if="unreadNotifications > 0" class="icon-badge">
        {{ unreadNotifications > 9 ? '9+' : unreadNotifications }}
      </span>
    </Button>

    <Button class="user-trigger" aria-haspopup="true" @click="toggleMenu">
      <span class="user-initial">{{ initial }}</span>
      <span class="user-meta">
        <span class="user-role">{{ roleLabel }}</span>
        <span class="user-name">{{ app.profile.full_name }}</span>
      </span>
      <i class="pi pi-chevron-down"></i>
    </Button>

    <Popover ref="menu">
      <div class="user-menu-card">
        <div class="user-menu-head">
          <div class="avatar-box">
            <i class="pi pi-user"></i>
          </div>
          <div>
            <p class="user-menu-name">{{ app.profile.full_name }}</p>
            <p class="user-menu-mail">{{ app.profile.email }}</p>
          </div>
        </div>
        <div class="user-menu-role">{{ roleLabel }}</div>
        <Button class="user-menu-signout" @click="handleSignOut">
          <i class="pi pi-sign-out"></i>
          <span>Cerrar sesión</span>
        </Button>
      </div>
    </Popover>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Button from 'primevue/button';
import Popover from 'primevue/popover';
import { app, signOut, unreadNotifications } from '@/stores/app';
import { ROLE_LABELS } from '@/types';

const menu = ref();
const initial = computed(() => {
  if (!app.profile) return '';
  const name = app.profile.full_name;
  return name ? name.charAt(0).toUpperCase() : '';
});
const roleLabel = computed(() => (app.profile ? ROLE_LABELS[app.profile.role] : ''));

function toggleMenu(event: Event) {
  menu.value?.toggle(event);
}

async function handleSignOut() {
  menu.value?.hide();
  await signOut();
}

defineExpose({ initial, roleLabel });
</script>
