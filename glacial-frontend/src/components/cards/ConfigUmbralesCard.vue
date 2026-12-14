<template>
  <div class="card">
    <div class="card-header">
      <i class="pi pi-sliders-h"></i>
      <h3 class="card-title">Umbrales Globales</h3>
    </div>

    <div class="card-body">
      <div class="config-field">
        <label class="config-label" for="config-threshold">
          Monto de Aprobación de Compras (USD)
        </label>
        <p class="config-hint">
          Las solicitudes de reabastecimiento que superen este monto requieren aprobación
          explícita del Gerente.
        </p>
        <InputNumber
          id="config-threshold"
          v-model="configForm.approvalThreshold"
          :min="0"
          class="w-full"
        />
      </div>

      <div class="config-field">
        <label class="config-label" for="config-expiry">
          Días de Expiración de Borradores
        </label>
        <p class="config-hint">
          Los borradores de pedido expiran automáticamente después de este número de
          días.
        </p>
        <InputNumber
          id="config-expiry"
          v-model="configForm.draftExpiryDays"
          :min="1"
          class="w-full"
        />
      </div>

      <div class="config-field config-grid-2">
        <div>
          <label class="config-label" for="config-effectiveness">
            Meta de Efectividad Preventiva (%)
          </label>
          <InputNumber
            id="config-effectiveness"
            v-model="configForm.preventiveEffectivenessTarget"
            :min="0"
            :max="100"
            class="w-full"
          />
        </div>
        <div>
          <label class="config-label" for="config-breaks">
            Meta de Roturas de Stock
          </label>
          <InputNumber
            id="config-breaks"
            v-model="configForm.stockBreakTarget"
            :min="0"
            class="w-full"
          />
        </div>
      </div>

      <div class="flex items-center gap-3 mt-4">
        <Button @click="saveConfig">
          <i class="pi pi-check"></i>
          <span>Guardar Configuración</span>
        </Button>
        <span v-if="saved" class="saved-note">Configuración guardada correctamente.</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Button from 'primevue/button';
import InputNumber from 'primevue/inputnumber';
import { app, updateConfig } from '@/stores/app';

const saved = ref(false);
const configForm = ref({ ...app.config });

function saveConfig() {
  updateConfig(configForm.value);
  saved.value = true;
  window.setTimeout(() => (saved.value = false), 3000);
}
</script>

<style scoped>
.config-field + .config-field {
  margin-top: 1.25rem;
}

.config-label {
  display: block;
  margin-bottom: 0.35rem;
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--frost-600);
}

.config-hint {
  margin-bottom: 0.5rem;
  font-size: 0.72rem;
  color: var(--frost-400);
}

.config-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.saved-note {
  font-size: 0.85rem;
  color: var(--emerald-600);
  animation: fade-in 0.3s ease;
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (max-width: 767px) {
  .config-grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
