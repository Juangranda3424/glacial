import { createApp } from 'vue';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import App from './App.vue';
import { initAuth } from '@/stores/app';
import 'primeicons/primeicons.css';
import './style.css';

const IcePreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#f0f9ff',
      100: '#e0f2fe',
      200: '#bae6fd',
      300: '#7dd3fc',
      400: '#38bdf8',
      500: '#0ea5e9',
      600: '#0284c7',
      700: '#0369a1',
      800: '#075985',
      900: '#0c4a6e',
      950: '#082f49',
    },
  },
});

const app = createApp(App);

app.use(PrimeVue, {
  ripple: true,
  locale: {
    accept: 'Sí',
    reject: 'No',
    choose: 'Elegir',
    upload: 'Subir',
    cancel: 'Cancelar',
    clear: 'Limpiar',
    apply: 'Aplicar',
    weak: 'Débil',
    medium: 'Media',
    strong: 'Fuerte',
    passwordPrompt: 'Escribe una contraseña',
    emptyFilterMessage: 'Sin resultados',
    emptySearchMessage: 'Sin resultados',
    emptyMessage: 'Sin opciones disponibles',
    selectionMessage: '{0} elementos seleccionados',
    emptySelectionMessage: 'Ningún elemento seleccionado',
    searchMessage: '{0} resultados disponibles',
    aria: {
      close: 'Cerrar',
      previous: 'Anterior',
      next: 'Siguiente',
      navigation: 'Navegación',
      firstPageLabel: 'Primera página',
      lastPageLabel: 'Última página',
      nextPageLabel: 'Página siguiente',
      prevPageLabel: 'Página anterior',
      rowsPerPageLabel: 'Filas por página',
      pageLabel: 'Página {page}',
      selectRow: 'Fila seleccionada',
      unselectRow: 'Fila no seleccionada',
    },
  },
  theme: {
    preset: IcePreset,
    options: {
      darkModeSelector: '.app-dark',
      cssLayer: false,
    },
  },
});
app.use(ToastService);

app.mount('#app');

void initAuth();
