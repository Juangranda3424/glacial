<template>
  <div class="stack-6">
    <div class="page-head">
      <div>
        <p class="eyebrow">Centro de avisos</p>
        <h2 class="page-title">Notificaciones</h2>
        <p class="page-subtitle">Mantente al día con el estado de tu operación.</p>
      </div>
      <Button
        severity="secondary"
        outlined
        :disabled="unreadNotifications === 0"
        @click="markAll"
      >
        <i class="pi pi-check-square"></i>
        <span>Marcar todas como leídas</span>
      </Button>
    </div>

    <div class="filter-bar">
      <i class="pi pi-filter"></i>
      <SelectButton
        v-model="filter"
        :options="filterOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
      />
    </div>

    <div class="notif-list">
      <article
        v-for="item in filtered"
        :key="item.id"
        class="card notif-card"
        :class="{ 'is-unread': !item.is_read }"
      >
        <div class="notif-icon" :class="toneFor(item.priority)">
          <i :class="`pi ${iconFor(item.category)}`"></i>
        </div>

        <div class="notif-body">
          <div class="notif-top">
            <div>
              <div class="notif-title-row">
                <h3 class="notif-title">{{ item.title }}</h3>
                <Tag v-if="!item.is_read" severity="info" value="Nueva" />
              </div>
              <p class="notif-text">{{ item.message }}</p>
            </div>
            <span class="notif-time">{{ timeLabel(item.created_at) }}</span>
          </div>

          <div class="notif-foot">
            <Tag
              :severity="prioritySeverity(item.priority)"
              :value="priorityLabel(item.priority)"
            />
            <Button
              v-if="!item.is_read"
              class="link-action"
              text
              @click="markOne(item)"
            >
              <i class="pi pi-check"></i>
              <span>Marcar como leída</span>
            </Button>
            <span v-else class="link-muted">
              <i class="pi pi-check"></i>
              <span>Leída</span>
            </span>
          </div>
        </div>
      </article>

      <div v-if="filtered.length === 0" class="card empty-state">
        <i class="pi pi-inbox"></i>
        <p>No hay notificaciones en esta categoría.</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Button from 'primevue/button';
import SelectButton from 'primevue/selectbutton';
import Tag from 'primevue/tag';
import {
  app,
  markAllNotificationsRead,
  markNotificationRead,
  unreadNotifications,
} from '@/stores/app';
import type { NotificationCategory, NotificationItem, NotificationPriority } from '@/types';

type NotificationFilter = NotificationCategory | 'todos';

const filterOptions: { label: string; value: NotificationFilter }[] = [
  { label: 'Todas', value: 'todos' },
  { label: 'Stock', value: 'stock' },
  { label: 'Pedidos', value: 'pedido' },
  { label: 'Recompra', value: 'recompra' },
  { label: 'Sistema', value: 'sistema' },
  { label: 'Despacho', value: 'despacho' },
];

const filter = ref<NotificationFilter>('todos');

const filtered = computed(() =>
  filter.value === 'todos'
    ? app.notifications
    : app.notifications.filter((item) => item.category === filter.value),
);

function iconFor(category: NotificationCategory) {
  switch (category) {
    case 'stock':
      return 'pi-box';
    case 'pedido':
      return 'pi-shopping-cart';
    case 'recompra':
      return 'pi-refresh';
    case 'despacho':
      return 'pi-truck';
    default:
      return 'pi-info-circle';
  }
}

function toneFor(priority: NotificationPriority) {
  if (priority === 'alta') return 'tone-red';
  if (priority === 'media') return 'tone-amber';
  return 'tone-ice';
}

function prioritySeverity(priority: NotificationPriority) {
  if (priority === 'alta') return 'danger';
  if (priority === 'media') return 'warn';
  return 'secondary';
}

function priorityLabel(priority: NotificationPriority) {
  if (priority === 'alta') return 'Prioridad alta';
  if (priority === 'media') return 'Prioridad media';
  return 'Informativa';
}

function timeLabel(date: string) {
  const hours = Math.max(1, Math.floor((Date.now() - new Date(date).getTime()) / 3600000));
  return hours < 24 ? `Hace ${hours} h` : `Hace ${Math.floor(hours / 24)} d`;
}

function markAll() {
  void markAllNotificationsRead();
}

function markOne(item: NotificationItem) {
  void markNotificationRead(item.id);
}
</script>
