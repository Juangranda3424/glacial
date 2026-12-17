<template>
  <Dialog
    :visible="visible"
    modal
    header="Ajustar Punto de Reorden"
    :style="{ width: 'min(24rem, 95vw)' }"
    @update:visible="emit('update:visible', $event)"
  >
    <div v-if="product" class="stack-4">
      <p class="page-subtitle" style="margin-top: 0">
        {{ product.name }} ({{ product.sku }})
      </p>
      <div>
        <label class="field-label" for="reorder-qty">Nuevo punto de reorden</label>
        <InputNumber id="reorder-qty" v-model="localQty" :min="0" show-buttons class="w-full" />
      </div>
    </div>

    <template #footer>
      <Button @click="emit('save', localQty)">
        <i class="pi pi-check"></i>
        <span>Guardar</span>
      </Button>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import type { Product } from '@/types';

const props = defineProps<{
  visible: boolean;
  product: Product | null;
  quantity: number;
}>();

const emit = defineEmits<{
  'update:visible': [value: boolean];
  save: [quantity: number];
}>();

const localQty = ref(props.quantity);

watch(
  () => props.quantity,
  (value) => {
    localQty.value = value;
  },
);
</script>
