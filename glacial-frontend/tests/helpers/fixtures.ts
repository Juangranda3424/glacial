import type {
  ConsumptionProfileDto,
  NotificationDto,
  OrderDto,
  ProductDto,
  ReplenishmentDto,
  StockAlertDto,
  SupplierDto,
  UserDto,
} from '@/lib/api';
import type { Client, OrderDraft, Product } from '@/types';
import { FetchMock, NO_CONTENT } from './fetch-mock';

export const IDS = {
  admin: '11111111-1111-4111-8111-111111111111',
  bodeguero: '22222222-2222-4222-8222-222222222222',
  vendedor: '33333333-3333-4333-8333-333333333333',
  cliente: '44444444-4444-4444-8444-444444444444',
  prodA: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  prodB: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  prodC: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  order1: 'dddddddd-dddd-4ddd-8ddd-dddddddd0001',
  order2: 'dddddddd-dddd-4ddd-8ddd-dddddddd0002',
  alert1: 'eeeeeeee-eeee-4eee-8eee-eeeeeeee0001',
  supplier1: 'ffffffff-ffff-4fff-8fff-ffffffff0001',
  person1: '99999999-9999-4999-8999-999999999991',
} as const;

export type RoleName = 'ADMIN' | 'BODEGUERO' | 'VENDEDOR' | 'CLIENTE';

export function userDto(
  id: string,
  role: RoleName | null,
  overrides: Partial<UserDto> = {},
  names: { nombres?: string; apellidos?: string; correo?: string | null } = {},
): UserDto {
  const nombres = names.nombres ?? role ?? 'Sin';
  const apellidos = names.apellidos ?? 'Prueba';
  return {
    id_usuario: id,
    id_persona: `persona-${id}`,
    username: `${(role ?? 'norole').toLowerCase()}@glacial.test`,
    estado: true,
    fecha_creacion: '2026-01-01T00:00:00Z',
    persona: {
      id_persona: `persona-${id}`,
      identificacion: '1712345678',
      nombres,
      apellidos,
      correo: names.correo === undefined ? `${(role ?? 'norole').toLowerCase()}@glacial.test` : names.correo,
      telefono: null,
      direccion: null,
      estado: true,
    },
    roles: role
      ? [{ estado: true, rol: { id_rol: `rol-${role}`, nombre: role, estado: true } }]
      : [],
    ...overrides,
  };
}

export const ALL_USERS = [
  userDto(IDS.admin, 'ADMIN'),
  userDto(IDS.bodeguero, 'BODEGUERO'),
  userDto(IDS.vendedor, 'VENDEDOR'),
  userDto(IDS.cliente, 'CLIENTE', {}, { nombres: 'Clara', apellidos: 'Cliente' }),
];

export function productDto(id: string, overrides: Partial<ProductDto> = {}): ProductDto {
  return {
    id_producto: id,
    id_categoria: 'cat-1',
    codigo_sku: `SKU-${id.slice(0, 4)}`,
    nombre: `Producto ${id.slice(0, 4)}`,
    precio_unitario: 2.5,
    stock_actual: 100,
    punto_reorden: 20,
    clasificacion_abc: 'A',
    url_modelo_3d: null,
    estado: true,
    categoria: { nombre: 'Paletas' },
    ...overrides,
  };
}

export const PRODUCTS: ProductDto[] = [
  productDto(IDS.prodA, { nombre: 'Paleta Fresa', stock_actual: 100, punto_reorden: 20, categoria: { nombre: 'Paletas' } }),
  productDto(IDS.prodB, {
    nombre: 'Cono Vainilla',
    stock_actual: 5,
    punto_reorden: 20,
    clasificacion_abc: 'B',
    categoria: { nombre: 'Conos' },
    url_modelo_3d: 'models/cono.glb',
  }),
  productDto(IDS.prodC, {
    nombre: 'Litro Chocolate',
    stock_actual: 0,
    punto_reorden: 0,
    clasificacion_abc: null,
    categoria: { nombre: 'Litros' },
    estado: false,
  }),
];

export function orderDto(id: string, overrides: Partial<OrderDto> = {}): OrderDto {
  return {
    id_pedido: id,
    id_usuario_cliente: IDS.cliente,
    id_usuario_vendedor: IDS.vendedor,
    origen_pedido: 'web',
    estado_pedido: 'pendiente',
    total: 25,
    fecha_pedido: '2026-12-01T10:00:00Z',
    detalles: [
      {
        id_detalle: `det-${id}`,
        id_pedido: id,
        id_producto: IDS.prodA,
        cantidad: 10,
        precio_unitario: 2.5,
        subtotal: 25,
      },
    ],
    ...overrides,
  };
}

export const ALERT: StockAlertDto = {
  id_alerta_stock: IDS.alert1,
  id_producto: IDS.prodB,
  stock_detectado: 5,
  estado_alerta: 'PENDIENTE',
  fecha_generacion: '2026-12-01T00:00:00Z',
  producto: { codigo_sku: 'SKU-bbbb', nombre: 'Cono Vainilla', stock_actual: 5, punto_reorden: 20 },
};

export const SUPPLIER: SupplierDto = {
  id_proveedor: IDS.supplier1,
  id_persona: IDS.person1,
  ruc_proveedor: '0992345678001',
  persona: {
    id_persona: IDS.person1,
    identificacion: '0992345678001',
    nombres: 'Helados',
    apellidos: 'Industrial',
    correo: 'ventas@industrial.test',
    telefono: '042288456',
    direccion: 'Av. Industrial 1',
    estado: true,
  },
};

export const PROFILE: ConsumptionProfileDto = {
  id_perfil: 'perfil-1',
  id_usuario: IDS.cliente,
  frecuencia_dias_fc: 7,
  consumo_semanal_ce: 10,
  fecha_ultima_compra: '2026-12-01',
  fecha_estimada_agotamiento: '2999-01-01',
};

export const NOTIFICATIONS: NotificationDto[] = [
  {
    id_notificacion: 'dddddddd-dddd-4ddd-8ddd-00000000aa01',
    id_usuario: IDS.admin,
    tipo_destinatario: 'BODEGUERO',
    mensaje: 'Stock bajo urgente en cono',
    estado_envio: 'ENVIADO',
    fecha_envio: '2026-12-01T00:00:00Z',
  },
  {
    id_notificacion: 'dddddddd-dddd-4ddd-8ddd-00000000aa02',
    id_usuario: IDS.admin,
    tipo_destinatario: 'CLIENTE',
    mensaje: 'Tu pedido fue recibido',
    estado_envio: 'LEIDA',
    fecha_envio: '2026-12-02T00:00:00Z',
  },
];

export const REPLENISHMENT: ReplenishmentDto = {
  id_solicitud: 'dddddddd-dddd-4ddd-8ddd-00000000bb01',
  id_proveedor: IDS.supplier1,
  id_alerta_stock: IDS.alert1,
  id_usuario_bodeguero: IDS.bodeguero,
  nombre_proveedor: 'Helados Industrial',
  correo_proveedor: 'ventas@industrial.test',
  cantidad_solicitada: 30,
  estado_solicitud: 'enviada',
  fecha_envio: '2026-12-03T00:00:00Z',
};

/** Registers a complete default backend for the given logged-in role. */
export function mockBackend(role: RoleName, mock = new FetchMock()): FetchMock {
  const me = ALL_USERS.find((u) => u.roles[0]?.rol.nombre === role) ?? ALL_USERS[3]!;
  mock
    .on('POST', '/api/auth/refresh', { accessToken: 'tok-refresh' })
    .on('POST', '/api/auth/login', { accessToken: 'tok-login' })
    .on('POST', '/api/auth/register', { accessToken: 'tok-register' })
    .on('POST', '/api/auth/logout', NO_CONTENT)
    .on('GET', '/api/users/me', me)
    .on('GET', '/api/users', { data: ALL_USERS, total: 4, page: 1, limit: 100 })
    .on('GET', '/api/products', { data: PRODUCTS, total: 3, page: 1, limit: 100 })
    .on('GET', '/api/movements', {
      data: [
        {
          id_movimiento: 'm-1',
          id_producto: IDS.prodA,
          id_usuario_bodeguero: IDS.bodeguero,
          tipo_movimiento: 'SALIDA',
          cantidad: 7,
          stock_resultante: 93,
          observacion: 'venta',
          fecha_movimiento: '2026-12-05T10:00:00Z',
          producto: { codigo_sku: 'SKU-aaaa', nombre: 'Paleta Fresa' },
          bodeguero: { username: 'bodeguero@glacial.test' },
        },
        {
          id_movimiento: 'm-2',
          id_producto: IDS.prodB,
          id_usuario_bodeguero: IDS.bodeguero,
          tipo_movimiento: 'ENTRADA',
          cantidad: 50,
          stock_resultante: 55,
          observacion: null,
          fecha_movimiento: '2026-12-04T10:00:00Z',
        },
        {
          id_movimiento: 'm-3',
          id_producto: 'unknown-product',
          id_usuario_bodeguero: IDS.bodeguero,
          tipo_movimiento: 'AJUSTE_POSITIVO',
          cantidad: 1,
          stock_resultante: 1,
          observacion: null,
          fecha_movimiento: '2026-12-03T10:00:00Z',
        },
      ],
      total: 3,
      page: 1,
      limit: 100,
    })
    .on('GET', '/api/kardex/alerts', { data: [ALERT], total: 1, page: 1, limit: 100 })
    .on('GET', '/api/pedidos', {
      data: [orderDto(IDS.order1), orderDto(IDS.order2, { estado_pedido: 'confirmado', id_usuario_vendedor: null })],
      total: 2,
      page: 1,
      limit: 50,
    })
    .on('GET', new RegExp(`^/api/pedidos/(${IDS.order1}|${IDS.order2})$`), (call) =>
      orderDto(call.path.split('/').pop() as string, {
        estado_pedido: call.path.endsWith('0002') ? 'confirmado' : 'pendiente',
        id_usuario_vendedor: call.path.endsWith('0002') ? null : IDS.vendedor,
      }),
    )
    .on('GET', '/api/proveedores', { data: [SUPPLIER], total: 1, page: 1, limit: 100 })
    .on('GET', '/api/perfiles-consumo', { data: [PROFILE], total: 1, page: 1, limit: 100 })
    .on('GET', '/api/perfiles-consumo/me', PROFILE)
    .on('GET', '/api/notificaciones', { data: NOTIFICATIONS, total: 2, page: 1, limit: 100 })
    .on('GET', '/api/solicitudes-reabastecimiento', { data: [REPLENISHMENT], total: 1, page: 1, limit: 100 })
    .on('POST', '/api/movements', {})
    .on('PATCH', /^\/api\/products\//, {})
    .on('POST', '/api/pedidos', {})
    .on('PATCH', /^\/api\/pedidos\//, {})
    .on('POST', '/api/personas', { id_persona: IDS.person1, identificacion: '0992345678001' })
    .on('PATCH', /^\/api\/personas\//, {})
    .on('POST', '/api/proveedores', {})
    .on('PATCH', /^\/api\/proveedores\//, {})
    .on('DELETE', /^\/api\/proveedores\//, NO_CONTENT)
    .on('POST', '/api/notificaciones', {})
    .on('PATCH', /^\/api\/notificaciones\//, {})
    .on('POST', '/api/solicitudes-reabastecimiento', {})
    .on('PATCH', /^\/api\/solicitudes-reabastecimiento\//, {});
  return mock;
}

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    sku: 'SKU-1',
    name: 'Paleta Fresa',
    category: 'Paletas',
    flavor: 'Fresa',
    size: '60 ml',
    price: 2.5,
    stock: 100,
    minStock: 20,
    reorderPoint: 20,
    image: 'data:image/png;base64,AAA',
    color: '#ff0000',
    soldCount: 3,
    expiryDate: '2027-01-01',
    batch: 'L-1',
    abcClass: 'A',
    isActive: true,
    has3DModel: true,
    modelUrl: 'models/paleta.glb',
    ...overrides,
  };
}

export function makeOrder(overrides: Partial<OrderDraft> = {}): OrderDraft {
  return {
    id: 'order-1234',
    items: [{ productId: 'p1', productName: 'Paleta Fresa', quantity: 10, price: 2.5 }],
    status: 'pendiente',
    createdAt: '2026-12-01',
    createdBy: 'Vendedor X',
    total: 25,
    ...overrides,
  };
}

export function makeClient(overrides: Partial<Client> = {}): Client {
  return {
    id: 'c1',
    name: 'Clara Cliente',
    lastPurchaseDate: '2026-12-01',
    purchaseCount: 2,
    avgFrequencyDays: 7,
    estimatedStockOutDate: '2026-11-20',
    status: 'urgente',
    suggestedProducts: ['p1'],
    ...overrides,
  };
}
