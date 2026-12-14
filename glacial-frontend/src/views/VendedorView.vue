<template>
  <div class="stack-6">
    <div v-if="sentMsg" class="success-banner animate-slide-up">
      <i class="pi pi-check-circle"></i>
      <span>{{ sentMsg }}</span>
    </div>

    <div class="page-head-row">
      <div>
        <p class="eyebrow">Panel comercial</p>
        <h2 class="page-title">Sugerencias de Recompra</h2>
      </div>
      <Button class="badge-count" severity="secondary" outlined @click="showOrders = true">
        <i class="pi pi-file"></i>
        <span>Mis Pedidos</span>
        <span v-if="app.orders.length > 0" class="floating-count">{{ app.orders.length }}</span>
      </Button>
    </div>

    <div class="stat-grid">
      <KpiCard
        icon="pi-exclamation-triangle"
        label="Urgentes"
        :value="urgentClients.length"
        tone="red"
      />
      <KpiCard icon="pi-clock" label="Próximos" :value="upcomingClients.length" tone="amber" />
      <KpiCard icon="pi-chart-line" label="Normal" :value="normalClients.length" tone="emerald" />
    </div>

    <section v-if="urgentClients.length > 0" class="client-group">
      <h3 class="group-title danger">
        <i class="pi pi-exclamation-triangle"></i>
        <span>Recompra Urgente</span>
      </h3>
      <div class="stack-3">
        <ClientCard
          v-for="client in urgentClients"
          :key="client.id"
          :client="client"
          @remind="sendReminder(client)"
          @build="openBuilder(client)"
        />
      </div>
    </section>

    <section v-if="upcomingClients.length > 0" class="client-group">
      <h3 class="group-title warning">
        <i class="pi pi-clock"></i>
        <span>Próximos a Agotar</span>
      </h3>
      <div class="stack-3">
        <ClientCard
          v-for="client in upcomingClients"
          :key="client.id"
          :client="client"
          @remind="sendReminder(client)"
          @build="openBuilder(client)"
        />
      </div>
    </section>

    <section v-if="normalClients.length > 0" class="client-group">
      <h3 class="group-title success">
        <i class="pi pi-check"></i>
        <span>Stock Suficiente</span>
      </h3>
      <div class="stack-3">
        <ClientCard
          v-for="client in normalClients"
          :key="client.id"
          :client="client"
          @remind="sendReminder(client)"
          @build="openBuilder(client)"
        />
      </div>
    </section>

    <DraftBuilderDialog
      v-model:visible="builderVisible"
      :client="selectedClient"
      @sent="onDraftSent"
    />

    <MisPedidosDialog v-model:visible="showOrders" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Button from 'primevue/button';
import KpiCard from '@/components/KpiCard.vue';
import ClientCard from '@/components/cards/ClientCard.vue';
import DraftBuilderDialog from '@/components/dialogs/DraftBuilderDialog.vue';
import MisPedidosDialog from '@/components/dialogs/MisPedidosDialog.vue';
import { app, pushNotification } from '@/stores/app';
import type { Client } from '@/types';

const selectedClient = ref<Client | null>(null);
const showOrders = ref(false);
const sentMsg = ref('');

const urgentClients = computed(() => app.clients.filter((c) => c.status === 'urgente'));
const upcomingClients = computed(() => app.clients.filter((c) => c.status === 'proximo'));
const normalClients = computed(() => app.clients.filter((c) => c.status === 'normal'));

const builderVisible = computed({
  get: () => selectedClient.value !== null,
  set: (value: boolean) => {
    if (!value) selectedClient.value = null;
  },
});

function openBuilder(client: Client) {
  selectedClient.value = client;
}

function onDraftSent(clientName: string) {
  sentMsg.value = `Borrador enviado a ${clientName}. Recibirá un recordatorio de confirmación.`;
  window.setTimeout(() => (sentMsg.value = ''), 5000);
}

function sendReminder(client: Client) {
  void pushNotification({
    title: 'Recordatorio de recompra',
    message: 'Estimamos que tu stock se agota pronto. Confirma tu pedido sugerido.',
    category: 'recompra',
    priority: client.status === 'urgente' ? 'alta' : 'media',
  });
  sentMsg.value = `Recordatorio preventivo enviado a ${client.name}.`;
  window.setTimeout(() => (sentMsg.value = ''), 4000);
}
</script>
