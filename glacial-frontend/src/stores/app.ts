import { computed, reactive } from 'vue';
import type {
  Role,
  Product,
  KardexMovement,
  OrderDraft,
  OrderDraftItem,
  NotificationItem,
  Client,
  ReplenishmentRequest,
  AuditLogEntry,
  GlobalConfig,
  MovementType,
  ReplenishmentStatus,
  OrderStatus,
  Supplier,
  StockStatus,
} from '@/types';
import {
  apiErrorMessage,
  authApi,
  clearAccessToken,
  commercialApi,
  inventoryApi,
  refreshSession,
  setAccessToken,
} from '@/lib/api';
import type {
  ConsumptionProfileDto,
  InventoryMovementType,
  OrderDto,
  ProductDto,
  Query,
  StockAlertDto,
  SupplierDto,
  UserDto,
} from '@/lib/api';

const DEFAULT_CONFIG: GlobalConfig = {
  approvalThreshold: 0,
  draftExpiryDays: 0,
  preventiveEffectivenessTarget: 0,
  stockBreakTarget: 0,
};

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  username?: string;
}

export interface AuthResult {
  error?: string;
  message?: string;
}

interface SessionLike {
  access_token: string | null;
}

interface UserLike {
  id: string;
  username?: string;
}

export const app = reactive({
  session: null as SessionLike | null,
  user: null as UserLike | null,
  profile: null as Profile | null,
  authReady: false,

  products: [] as Product[],
  movements: [] as KardexMovement[],
  orders: [] as OrderDraft[],
  clients: [] as Client[],
  replenishments: [] as ReplenishmentRequest[],
  auditLogs: [] as AuditLogEntry[],
  config: { ...DEFAULT_CONFIG } as GlobalConfig,
  suppliers: [] as Supplier[],
  draftCart: [] as OrderDraftItem[],
  notifications: [] as NotificationItem[],
});

export const role = computed<Role>(() => app.profile?.role ?? 'cliente');

export const criticalProducts = computed(() =>
  app.products.filter((p) => p.isActive && getStockStatus(p) === 'critico'),
);

export const pendingOrderCount = computed(() => app.orders.filter((o) => o.status === 'pendiente').length);

export const totalStock = computed(() => app.products.reduce((sum, p) => sum + p.stock, 0));

export const criticalAlerts = computed(() => criticalProducts.value.length);

export const unreadNotifications = computed(() => app.notifications.filter((n) => !n.is_read).length);

export const pendingReplenishments = computed(() =>
  app.replenishments.filter((r) => r.status === 'pendiente_aprobacion'),
);

export function getStockStatus(p: Product): StockStatus {
  if (p.reorderPoint <= 0) return 'sin_configurar';
  return p.stock <= p.reorderPoint ? 'critico' : 'normal';
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: string | undefined | null): boolean => Boolean(value && UUID_RE.test(value));

const PRODUCT_IMAGE_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23e0f2fe'/%3E%3Ctext x='50%25' y='55%25' font-size='140' text-anchor='middle' fill='%230ea5e9'%3E%E2%9D%84%3C/text%3E%3C/svg%3E";

const CATEGORY_NAMES: Product['category'][] = ['Paletas', 'Vasos', 'Litros', 'Conos', 'Especiales'];

const ROLE_BY_NAME: Record<string, Role> = {
  ADMIN: 'gerente',
  BODEGUERO: 'bodeguero',
  VENDEDOR: 'vendedor',
  CLIENTE: 'cliente',
};

const clientProfileActivity = new Map<string, ConsumptionProfileDto>();

function buildFullName(persona?: { nombres?: string; apellidos?: string } | null): string {
  return `${persona?.nombres ?? ''} ${persona?.apellidos ?? ''}`.trim();
}

function resolveUserRole(user: UserDto): Role {
  const names = (user.roles ?? [])
    .filter((assignment) => assignment.estado && assignment.rol?.estado)
    .map((assignment) => assignment.rol.nombre.toUpperCase());
  for (const key of ['ADMIN', 'BODEGUERO', 'VENDEDOR', 'CLIENTE']) {
    if (names.includes(key)) return ROLE_BY_NAME[key] as Role;
  }
  return 'cliente';
}

export function mapProfile(user: UserDto): Profile {
  return {
    id: user.id_usuario,
    full_name: buildFullName(user.persona) || user.username,
    email: user.persona?.correo ?? user.username,
    role: resolveUserRole(user),
    is_active: user.estado,
    username: user.username,
  };
}

function daysBetween(from: Date, to: Date): number {
  return Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function asDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function splitName(fullName: string): { nombres: string; apellidos: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { nombres: 'Proveedor', apellidos: 'Proveedor' };
  if (parts.length === 1) return { nombres: parts[0] as string, apellidos: parts[0] as string };
  return { nombres: parts[0] as string, apellidos: parts.slice(1).join(' ') };
}

/* ------------------------------------------------------------------ */
/* Sesión y perfil                                                     */
/* ------------------------------------------------------------------ */

let authInitialized = false;
let users: UserDto[] = [];
let alerts: StockAlertDto[] = [];
let consumptionProfiles: ConsumptionProfileDto[] = [];

function isStaffRole(value: Role = role.value): boolean {
  return value === 'bodeguero' || value === 'gerente';
}

function userName(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  const found = users.find((u) => u.id_usuario === id);
  if (!found) return undefined;
  return buildFullName(found.persona) || found.username;
}

function resetAppData() {
  app.products = [];
  app.movements = [];
  app.orders = [];
  app.clients = [];
  app.replenishments = [];
  app.auditLogs = [];
  app.config = { ...DEFAULT_CONFIG };
  app.suppliers = [];
  app.notifications = [];
  app.draftCart = [];
  users = [];
  alerts = [];
  consumptionProfiles = [];
  clientProfileActivity.clear();
}

function clearSession() {
  clearAccessToken();
  app.session = null;
  app.user = null;
  app.profile = null;
  resetAppData();
}

function applySession(user: UserDto) {
  app.session = { access_token: null };
  app.user = { id: user.id_usuario, username: user.username };
  app.profile = mapProfile(user);
  users = [user];
}

export async function initAuth() {
  if (authInitialized) return;
  authInitialized = true;

  try {
    const refreshed = await refreshSession();
    if (!refreshed) return;
    const me = await authApi.me();
    applySession(me);
    void hydrate();
  } catch {
    clearSession();
  } finally {
    app.authReady = true;
  }
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  try {
    const { accessToken } = await authApi.login(email.trim(), password);
    setAccessToken(accessToken);
    const me = await authApi.me();
    applySession(me);
    app.session = { access_token: accessToken };
    void hydrate();
    return {};
  } catch (error) {
    clearSession();
    return { error: apiErrorMessage(error, 'Correo o contraseña incorrectos.') };
  }
}

export async function signUp(
  fullName: string,
  email: string,
  password: string,
  identificacion: string,
): Promise<AuthResult> {
  const identification = identificacion.trim();
  if (identification.length < 5) {
    return { error: 'La identificación debe tener al menos 5 caracteres.' };
  }
  const { nombres, apellidos } = splitName(fullName);

  try {
    const { accessToken } = await authApi.register({
      username: email.trim(),
      password,
      person: {
        identificacion: identification,
        nombres,
        apellidos,
        correo: email.trim(),
      },
    });
    setAccessToken(accessToken);
    const me = await authApi.me();
    applySession(me);
    app.session = { access_token: accessToken };
    void hydrate();
    return { message: 'Cuenta creada. Bienvenido.' };
  } catch (error) {
    return { error: apiErrorMessage(error, 'No se pudo crear la cuenta.') };
  }
}

export async function signOut() {
  try {
    await authApi.logout();
  } catch {
    /* la sesión local se cierra igual */
  }
  clearSession();
}

/* ------------------------------------------------------------------ */
/* Hidratación desde los microservicios                                */
/* ------------------------------------------------------------------ */

async function hydrate() {
  await Promise.allSettled([
    loadUsers(),
    loadProducts(),
    loadSuppliers(),
    loadNotifications(),
    loadAlerts(),
  ]);

  await Promise.allSettled([loadMovements(), loadOrders()]);
  applySoldCounts();

  await Promise.allSettled([loadClients(), loadReplenishments()]);
}

async function loadUsers() {
  if (!(role.value === 'gerente' || role.value === 'vendedor')) return;
  try {
    const page = await authApi.listUsers({ onlyActive: true });
    users = page.data;
  } catch (error) {
    console.warn('[glacial] No se pudo cargar la lista de usuarios', error);
  }
}

function categoryFrom(name: string | undefined, previous?: Product): Product['category'] {
  if (name) {
    const match = CATEGORY_NAMES.find((c) => c.toLowerCase() === name.trim().toLowerCase());
    if (match) return match;
  }
  return previous?.category ?? 'Especiales';
}

function mapProduct(dto: ProductDto, previous?: Product): Product {
  const reorderPoint = Number(dto.punto_reorden ?? 0);
  return {
    id: dto.id_producto,
    sku: dto.codigo_sku,
    name: dto.nombre,
    category: categoryFrom(dto.categoria?.nombre, previous),
    flavor: previous?.flavor ?? '',
    size: previous?.size ?? '',
    price: Number(dto.precio_unitario ?? 0),
    stock: Number(dto.stock_actual ?? 0),
    minStock: previous?.minStock ?? reorderPoint,
    reorderPoint,
    image: previous?.image ?? PRODUCT_IMAGE_FALLBACK,
    color: previous?.color ?? '#38bdf8',
    soldCount: previous?.soldCount ?? 0,
    expiryDate: previous?.expiryDate ?? '',
    batch: previous?.batch ?? dto.codigo_sku,
    abcClass: (dto.clasificacion_abc ?? previous?.abcClass ?? 'C') as Product['abcClass'],
    isActive: dto.estado,
    has3DModel: Boolean(dto.url_modelo_3d),
  };
}

async function loadProducts() {
  try {
    const page = await inventoryApi.listProducts();
    const previous = new Map(app.products.map((p) => [p.id, p]));
    app.products = page.data.map((dto) => mapProduct(dto, previous.get(dto.id_producto)));
  } catch (error) {
    console.warn('[glacial] No se pudo cargar el inventario', error);
  }
}

function mapMovement(dto: {
  id_movimiento: string;
  id_producto: string;
  tipo_movimiento: string;
  cantidad: number;
  stock_resultante: number;
  observacion: string | null;
  fecha_movimiento: string;
  producto?: { nombre: string } | null;
  bodeguero?: { username: string } | null;
}): KardexMovement {
  const product = app.products.find((p) => p.id === dto.id_producto);
  const type: MovementType =
    dto.tipo_movimiento === 'ENTRADA'
      ? 'entrada'
      : dto.tipo_movimiento === 'SALIDA'
        ? 'salida'
        : 'ajuste';
  return {
    id: dto.id_movimiento,
    date: (dto.fecha_movimiento ?? '').slice(0, 10),
    productId: dto.id_producto,
    productName: dto.producto?.nombre ?? product?.name ?? 'Producto',
    type,
    quantity: Number(dto.cantidad ?? 0),
    /* v8 ignore next 2 */
    responsible: dto.bodeguero?.username ?? app.profile?.full_name ?? 'Bodeguero',
    note: dto.observacion ?? undefined,
    saldoResultante: Number(dto.stock_resultante ?? 0),
  };
}

export interface MovementFilters {
  q?: string;
  desde?: string;
  hasta?: string;
  tipo?: InventoryMovementType;
}

export async function loadMovements(filters: MovementFilters = {}) {
  if (!isStaffRole()) return;
  try {
    const query: Query = { page: 1, limit: 100 };
    if (filters.q?.trim()) query['q'] = filters.q.trim();
    if (filters.desde) query['desde'] = filters.desde;
    if (filters.hasta) query['hasta'] = filters.hasta;
    if (filters.tipo) query['tipo'] = filters.tipo;

    const page = await inventoryApi.listMovements(query);
    app.movements = page.data.map(mapMovement);
  } catch (error) {
    console.warn('[glacial] No se pudo cargar el kardex', error);
  }
}

async function loadAlerts() {
  if (!isStaffRole()) return;
  try {
    const page = await inventoryApi.listAlerts({ estado: 'PENDIENTE' });
    alerts = page.data;
  } catch (error) {
    console.warn('[glacial] No se pudieron cargar las alertas de stock', error);
  }
}

function applySoldCounts() {
  if (!isStaffRole()) return;
  const sold = new Map<string, number>();
  for (const movement of app.movements) {
    if (movement.type !== 'salida') continue;
    sold.set(movement.productId, (sold.get(movement.productId) ?? 0) + movement.quantity);
  }
  if (sold.size === 0) return;
  app.products = app.products.map((product) => {
    const total = sold.get(product.id);
    return total === undefined ? product : { ...product, soldCount: total };
  });
}

function mapOrderStatus(raw: string | null | undefined): OrderStatus {
  const value = String(raw ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  const allowed: OrderStatus[] = [
    'borrador',
    'pendiente',
    'aprobado',
    'rechazado',
    'confirmado',
    'despachado',
    'en_transito',
  ];
  return (allowed.find((status) => status === value) ?? 'pendiente') as OrderStatus;
}

const ORDER_STATUS_TO_API: Record<OrderStatus, string> = {
  borrador: 'borrador',
  pendiente: 'pendiente',
  aprobado: 'aprobado',
  rechazado: 'rechazado',
  confirmado: 'confirmado',
  despachado: 'despachado',
  en_transito: 'en_transito',
};

function mapOrder(dto: OrderDto): OrderDraft {
  const items: OrderDraftItem[] = (dto.detalles ?? []).map((detail) => {
    const product = app.products.find((p) => p.id === detail.id_producto);
    return {
      productId: detail.id_producto,
      productName: product?.name ?? 'Producto',
      quantity: Number(detail.cantidad ?? 0),
      price: Number(detail.precio_unitario ?? 0),
    };
  });
  return {
    id: dto.id_pedido,
    items,
    status: mapOrderStatus(dto.estado_pedido),
    createdAt: (dto.fecha_pedido ?? '').slice(0, 10),
    createdBy: userName(dto.id_usuario_vendedor) ?? 'Sistema',
    clientId: dto.id_usuario_cliente,
    clientName: userName(dto.id_usuario_cliente),
    total: Number(dto.total ?? 0),
  };
}

async function loadOrders() {
  try {
    const page = await commercialApi.listOrders();
    const details = await Promise.allSettled(
      page.data.map((order) => commercialApi.getOrder(order.id_pedido)),
    );
    app.orders = page.data.map((order, index) => {
      const detail = details[index];
      return mapOrder(detail?.status === 'fulfilled' ? detail.value : order);
    });
  } catch (error) {
    console.warn('[glacial] No se pudieron cargar los pedidos', error);
  }
}

async function loadSuppliers() {
  try {
    const page = await commercialApi.listSuppliers({ only_active: false });
    app.suppliers = page.data.map(mapSupplier);
  } catch (error) {
    console.warn('[glacial] No se pudieron cargar los proveedores', error);
  }
}

function mapSupplier(dto: SupplierDto): Supplier {
  return {
    id: dto.id_proveedor,
    name: buildFullName(dto.persona) || dto.ruc_proveedor,
    ruc: dto.ruc_proveedor,
    address: dto.persona?.direccion ?? '',
    email: dto.persona?.correo ?? '',
    phone: dto.persona?.telefono ?? '',
    personaId: dto.id_persona,
  };
}

function clientStatus(
  estimatedStockOutDate: string | null,
  lastPurchaseDate: string | null,
  avgFrequencyDays: number,
): Client['status'] {
  const today = new Date();
  const estimated = asDate(estimatedStockOutDate);
  if (estimated) {
    const remaining = daysBetween(today, estimated);
    if (remaining <= 7) return 'urgente';
    if (remaining <= 14) return 'proximo';
    return 'normal';
  }
  const lastPurchase = asDate(lastPurchaseDate);
  if (lastPurchase && avgFrequencyDays > 0) {
    const nextPurchase = addDays(lastPurchase, avgFrequencyDays);
    const remaining = daysBetween(today, nextPurchase);
    if (remaining <= 0) return 'urgente';
    if (remaining <= 7) return 'proximo';
  }
  return 'normal';
}

async function loadClients() {
  try {
    const currentRole = role.value;
    if (currentRole === 'cliente') {
      await loadOwnClientProfile();
      return;
    }
    if (currentRole !== 'gerente' && currentRole !== 'vendedor') return;
    /* v8 ignore next 2 */
    if (users.length === 0) await loadUsers();

    if (currentRole === 'gerente' || currentRole === 'vendedor') {
      try {
        const page = await commercialApi.listConsumptionProfiles();
        consumptionProfiles = page.data;
      } catch {
        consumptionProfiles = [];
      }
    }

    clientProfileActivity.clear();
    for (const profile of consumptionProfiles) clientProfileActivity.set(profile.id_usuario, profile);

    const clientUsers = users.filter((user) => resolveUserRole(user) === 'cliente');
    if (clientUsers.length === 0) {
      app.clients = [];
      return;
    }

    app.clients = clientUsers.map((user) => {
      const activity = clientProfileActivity.get(user.id_usuario);
      const clientOrders = app.orders.filter((order) => order.clientId === user.id_usuario);
      const lastOrder = clientOrders[0];
      const lastPurchaseDate = activity?.fecha_ultima_compra ?? lastOrder?.createdAt ?? '';
      const avgFrequencyDays = Number(activity?.frecuencia_dias_fc ?? 0);
      const estimatedStockOutDate = activity?.fecha_estimada_agotamiento ?? '';
      const suggested = lastOrder?.items.map((item) => item.productId) ?? [];
      return {
        id: user.id_usuario,
        name: buildFullName(user.persona) || user.username,
        lastPurchaseDate,
        purchaseCount: clientOrders.length,
        avgFrequencyDays,
        estimatedStockOutDate,
        status: clientStatus(estimatedStockOutDate, lastPurchaseDate, avgFrequencyDays),
        suggestedProducts: suggested.length > 0 ? suggested : topProductIds(),
      };
    });
  /* v8 ignore next 3 */
  } catch (error) {
    console.warn('[glacial] No se pudieron cargar los clientes', error);
  }
}

async function loadOwnClientProfile() {
  const profile = app.profile;
  /* v8 ignore next 2 */
  if (!profile) return;
  let activity: ConsumptionProfileDto | null = null;
  try {
    activity = await commercialApi.getMyConsumptionProfile();
  } catch {
    activity = null;
  }
  const lastPurchaseDate = activity?.fecha_ultima_compra ?? '';
  const avgFrequencyDays = Number(activity?.frecuencia_dias_fc ?? 0);
  const estimatedStockOutDate = activity?.fecha_estimada_agotamiento ?? '';
  app.clients = [
    {
      id: profile.id,
      name: profile.full_name,
      lastPurchaseDate,
      purchaseCount: app.orders.filter((order) => order.clientId === profile.id).length,
      avgFrequencyDays,
      estimatedStockOutDate,
      status: clientStatus(estimatedStockOutDate, lastPurchaseDate, avgFrequencyDays),
      suggestedProducts: topProductIds(),
    },
  ];
}

function topProductIds(limit = 2): string[] {
  return [...app.products]
    .filter((product) => product.isActive && product.stock > 0)
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, limit)
    .map((product) => product.id);
}

function mapReplenishmentStatus(raw: string | null | undefined): ReplenishmentStatus {
  const value = String(raw ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  const allowed: ReplenishmentStatus[] = ['pendiente_aprobacion', 'enviada', 'en_transito', 'recibida'];
  return (allowed.find((status) => status === value) ?? 'enviada') as ReplenishmentStatus;
}

async function loadReplenishments() {
  if (!isStaffRole()) return;
  try {
    const page = await commercialApi.listReplenishments();
    app.replenishments = page.data.map((dto) => {
      const alert = alerts.find((item) => item.id_alerta_stock === dto.id_alerta_stock);
      const product = app.products.find((item) => item.id === alert?.id_producto);
      const quantity = Number(dto.cantidad_solicitada ?? 0);
      const price = product?.price ?? 0;
      const total = quantity * price;
      return {
        id: dto.id_solicitud,
        items: [
          {
            productId: alert?.id_producto ?? '',
            productName: product?.name ?? alert?.producto?.nombre ?? 'Producto',
            quantity,
            price,
          },
        ],
        total,
        status: mapReplenishmentStatus(dto.estado_solicitud),
        createdAt: (dto.fecha_envio ?? '').slice(0, 10),
        createdBy: userName(dto.id_usuario_bodeguero) ?? 'Bodeguero',
        supplier: dto.nombre_proveedor ?? 'Proveedor',
        requiresApproval: total > app.config.approvalThreshold,
        note: undefined,
      } satisfies ReplenishmentRequest;
    });
  } catch (error) {
    console.warn('[glacial] No se pudieron cargar las solicitudes de reabastecimiento', error);
  }
}

function notificationCategory(tipo: string, mensaje: string): NotificationItem['category'] {
  const text = `${tipo} ${mensaje}`.toLowerCase();
  if (text.includes('stock') || text.includes('inventario')) return 'stock';
  if (text.includes('pedido')) return 'pedido';
  if (text.includes('despacho') || text.includes('envio') || text.includes('envío')) return 'despacho';
  if (text.includes('sistema')) return 'sistema';
  return 'recompra';
}

function notificationTitle(tipo: string | null | undefined): string {
  const value = String(tipo ?? '').toUpperCase();
  if (value.includes('BODEGUERO')) return 'Alerta de inventario';
  if (value.includes('GERENTE') || value.includes('ADMIN')) return 'Aviso de operación';
  if (value.includes('VENDEDOR')) return 'Aviso comercial';
  if (value.includes('CLIENTE')) return 'Recordatorio de recompra';
  return 'Notificación';
}

async function loadNotifications() {
  try {
    const page = await commercialApi.listNotifications();
    app.notifications = page.data.map((dto) => {
      const message = dto.mensaje ?? '';
      const estado = String(dto.estado_envio ?? '').toUpperCase();
      return {
        id: dto.id_notificacion,
        user_id: dto.id_usuario,
        title: notificationTitle(dto.tipo_destinatario),
        message,
        category: notificationCategory(dto.tipo_destinatario ?? '', message),
        priority: /urgente|inmediat/i.test(message) ? 'alta' : 'normal',
        is_read: estado.includes('LEID'),
        created_at: dto.fecha_envio,
      } satisfies NotificationItem;
    });
  } catch (error) {
    console.warn('[glacial] No se pudieron cargar las notificaciones', error);
  }
}

async function refreshInventory() {
  await Promise.allSettled([loadProducts(), loadMovements(), loadAlerts()]);
  applySoldCounts();
}

/* ------------------------------------------------------------------ */
/* Auditoría local (los microservicios no exponen un endpoint propio)  */
/* ------------------------------------------------------------------ */

export function addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) {
  const newLog: AuditLogEntry = {
    ...entry,
    id: `a${Date.now()}`,
    timestamp: new Date().toISOString(),
  };
  app.auditLogs = [newLog, ...app.auditLogs];
}

/* ------------------------------------------------------------------ */
/* Inventario                                                          */
/* ------------------------------------------------------------------ */

export function addMovement(
  m: Omit<KardexMovement, 'id' | 'saldoResultante'>,
): { success: boolean; error?: string } {
  const product = app.products.find((p) => p.id === m.productId);
  if (!product) return { success: false, error: 'Producto no encontrado' };

  let delta = 0;
  let newStock = product.stock;

  if (m.type === 'entrada') {
    delta = m.quantity;
    newStock = product.stock + m.quantity;
  } else if (m.type === 'salida') {
    if (m.quantity > product.stock) {
      return {
        success: false,
        error: `Stock insuficiente. Disponible: ${product.stock}, solicitado: ${m.quantity}`,
      };
    }
    delta = -m.quantity;
    newStock = product.stock - m.quantity;
  } else {
    newStock = m.quantity;
    delta = m.quantity - product.stock;
  }

  const newMovement: KardexMovement = { ...m, id: `m${Date.now()}`, saldoResultante: newStock };
  app.movements = [newMovement, ...app.movements];

  app.products = app.products.map((p) =>
    p.id === m.productId
      ? {
          ...p,
          stock: newStock,
          soldCount: m.type === 'salida' ? p.soldCount + m.quantity : p.soldCount,
        }
      : p,
  );

  if (m.type === 'ajuste') {
    addAuditLog({
      user: m.responsible,
      action: 'Ajuste de inventario',
      entity: `${product.name} (${product.sku})`,
      oldValue: `${product.stock} unidades`,
      newValue: `${newStock} unidades`,
    });
  }

  if (m.type === 'ajuste' && delta === 0) return { success: true };

  const tipoMovimiento =
    m.type === 'entrada'
      ? 'ENTRADA'
      : m.type === 'salida'
        ? 'SALIDA'
        : delta > 0
          ? 'AJUSTE_POSITIVO'
          : 'AJUSTE_NEGATIVO';
  const cantidad = m.type === 'ajuste' ? Math.abs(delta) : m.quantity;
  const observacion =
    [m.note, m.justification].filter(Boolean).join(' | ').slice(0, 200) || null;

  void inventoryApi
    .createMovement({
      id_producto: m.productId,
      tipo_movimiento: tipoMovimiento,
      cantidad,
      observacion,
    })
    .then(() => refreshInventory())
    .catch((error) => {
      console.warn('[glacial] No se pudo registrar el movimiento en el kardex', error);
      void refreshInventory();
    });

  return { success: true };
}

export function updateProduct(id: string, updates: Partial<Product>) {
  const previous = app.products.find((p) => p.id === id);
  app.products = app.products.map((p) => (p.id === id ? { ...p, ...updates } : p));

  if (previous && updates.reorderPoint !== undefined) {
    addAuditLog({
      user: app.profile?.full_name ?? 'Usuario',
      action: 'Cambio de punto de reorden',
      entity: `${previous.name} (${previous.sku})`,
      oldValue: `${previous.reorderPoint}`,
      newValue: `${updates.reorderPoint}`,
    });
  }

  if (!isUuid(id)) return;

  const payload: Record<string, unknown> = {};
  if (updates.reorderPoint !== undefined) payload['punto_reorden'] = updates.reorderPoint;
  if (updates.price !== undefined) payload['precio_unitario'] = updates.price;
  if (updates.name !== undefined) payload['nombre'] = updates.name;
  if (updates.sku !== undefined) payload['codigo_sku'] = updates.sku;
  if (updates.abcClass !== undefined) payload['clasificacion_abc'] = updates.abcClass;
  if (Object.keys(payload).length === 0) return;

  void inventoryApi.updateProduct(id, payload).catch((error) => {
    console.warn('[glacial] No se pudo actualizar el producto', error);
    void loadProducts();
  });
}

export function toggleProductActive(id: string) {
  const product = app.products.find((p) => p.id === id);
  if (!product) return;
  const nextActive = !product.isActive;
  app.products = app.products.map((p) => (p.id === id ? { ...p, isActive: nextActive } : p));

  addAuditLog({
    user: app.profile?.full_name ?? 'Usuario',
    action: nextActive ? 'Activacion de producto' : 'Desactivacion de producto',
    entity: `${product.name} (${product.sku})`,
    oldValue: product.isActive ? 'Activo' : 'Inactivo',
    newValue: nextActive ? 'Activo' : 'Inactivo',
  });

  if (!isUuid(id)) return;
  void inventoryApi.updateProduct(id, { estado: nextActive }).catch((error) => {
    console.warn('[glacial] No se pudo cambiar el estado del producto', error);
    void loadProducts();
  });
}

/* ------------------------------------------------------------------ */
/* Carrito y pedidos                                                   */
/* ------------------------------------------------------------------ */

export function addToDraftCart(productId: string, quantity: number) {
  const product = app.products.find((p) => p.id === productId);
  if (!product) return;
  const existing = app.draftCart.find((i) => i.productId === productId);
  if (existing) {
    app.draftCart = app.draftCart.map((i) =>
      /* v8 ignore next */
      i.productId === productId ? { ...i, quantity: Math.max(1, i.quantity + quantity) } : i,
    );
    return;
  }
  app.draftCart = [
    ...app.draftCart,
    { productId, productName: product.name, quantity: Math.max(1, quantity), price: product.price },
  ];
}

export function removeFromDraftCart(productId: string) {
  app.draftCart = app.draftCart.filter((i) => i.productId !== productId);
}

export function clearDraftCart() {
  app.draftCart = [];
}

export function addOrder(items: OrderDraftItem[], clientId?: string, clientName?: string) {
  if (items.length === 0 || !app.user) return;
  const total = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const newOrder: OrderDraft = {
    id: `o${Date.now()}`,
    items,
    status: 'pendiente',
    /* v8 ignore next */
    createdAt: new Date().toISOString().split('T')[0] ?? '',
    /* v8 ignore next */
    createdBy: app.profile?.full_name ?? 'Usuario',
    clientId,
    clientName,
    total,
  };
  app.orders = [newOrder, ...app.orders];
  app.draftCart = [];

  const currentRole = role.value;
  const validClientId = isUuid(clientId) ? (clientId as string) : app.user.id;
  const payload = {
    id_usuario_cliente: currentRole === 'vendedor' ? validClientId : app.user.id,
    id_usuario_vendedor: currentRole === 'vendedor' ? app.user.id : null,
    origen_pedido: 'web',
    estado_pedido: 'pendiente',
    total,
    detalles: items.map((item) => ({
      id_producto: item.productId,
      cantidad: item.quantity,
      precio_unitario: Math.max(0.01, item.price),
    })),
  };

  void commercialApi
    .createOrder(payload)
    .then(() => loadOrders())
    .catch((error) => {
      console.warn('[glacial] No se pudo crear el pedido', error);
      void loadOrders();
    });
}

export function updateOrderStatus(id: string, status: OrderStatus) {
  app.orders = app.orders.map((order) => (order.id === id ? { ...order, status } : order));
  if (!isUuid(id)) return;
  void commercialApi
    .updateOrder(id, { estado_pedido: ORDER_STATUS_TO_API[status] })
    .then(() => loadOrders())
    .catch((error) => {
      console.warn('[glacial] No se pudo actualizar el estado del pedido', error);
      void loadOrders();
    });
}

export function updateOrderItems(id: string, items: OrderDraftItem[]) {
  const total = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
  app.orders = app.orders.map((order) => (order.id === id ? { ...order, items, total } : order));
  if (!isUuid(id)) return;
  void commercialApi.updateOrder(id, { total }).catch(() => {
    /* el detalle se confirma con el pedido; el total se reintenta al confirmar */
  });
}

export async function confirmOrder(id: string): Promise<{ success: boolean; error?: string }> {
  const order = app.orders.find((o) => o.id === id);
  if (!order) return { success: false, error: 'Pedido no encontrado' };

  for (const item of order.items) {
    const product = app.products.find((p) => p.id === item.productId);
    if (!product) return { success: false, error: `Producto ${item.productName} no encontrado` };
    if (product.stock < item.quantity) {
      return {
        success: false,
        error: `Stock insuficiente para ${item.productName}. Disponible: ${product.stock}`,
      };
    }
  }

  if (isUuid(id)) {
    try {
      await commercialApi.confirmOrder(id, order.total);
    } catch (error) {
      console.warn('[glacial] No se pudo confirmar el pedido', error);
      void loadOrders();
      return { success: false, error: apiErrorMessage(error, 'No se pudo confirmar el pedido.') };
    }
  }

  app.orders = app.orders.map((o) => (o.id === id ? { ...o, status: 'confirmado' as OrderStatus } : o));

  if (isUuid(id)) void loadOrders();

  return { success: true };
}

export function dispatchOrder(id: string) {
  const dispatchDate = new Date().toISOString().split('T')[0];
  app.orders = app.orders.map((o) =>
    o.id === id ? { ...o, status: 'despachado' as OrderStatus, dispatchDate } : o,
  );
  if (!isUuid(id)) return;
  void commercialApi
    .updateOrder(id, { estado_pedido: 'despachado' })
    .then(() => loadOrders())
    .catch((error) => {
      console.warn('[glacial] No se pudo despachar el pedido', error);
      void loadOrders();
    });
}

/* ------------------------------------------------------------------ */
/* Reabastecimiento                                                    */
/* ------------------------------------------------------------------ */

export function createReplenishment(
  items: OrderDraftItem[],
  supplier: string,
  note?: string,
): { success: boolean; requiresApproval: boolean } {
  const total = items.reduce((sum, item) => sum + item.quantity * item.price, 0);
  const requiresApproval = total > app.config.approvalThreshold;
  const status: ReplenishmentStatus = requiresApproval ? 'pendiente_aprobacion' : 'enviada';
  const newRequest: ReplenishmentRequest = {
    id: `r${Date.now()}`,
    items,
    total,
    status,
    /* v8 ignore next */
    createdAt: new Date().toISOString().split('T')[0] ?? '',
    /* v8 ignore next */
    createdBy: app.profile?.full_name ?? 'Usuario',
    supplier,
    requiresApproval,
    note,
  };
  app.replenishments = [newRequest, ...app.replenishments];

  if (!app.user) return { success: true, requiresApproval };

  const supplierEntity = app.suppliers.find((s) => s.name === supplier);
  void (async () => {
    try {
      const alertsPage = await inventoryApi.listAlerts({ estado: 'PENDIENTE' });
      alerts = alertsPage.data;

      for (const item of items) {
        const alert = alerts.find((entry) => entry.id_producto === item.productId);
        if (!alert) {
          console.warn(
            `[glacial] No hay alerta de stock pendiente para ${item.productName}; la solicitud quedó solo local`,
          );
          continue;
        }
        await commercialApi.createReplenishment({
          id_proveedor: isUuid(supplierEntity?.id) ? supplierEntity?.id : null,
          id_alerta_stock: alert.id_alerta_stock,
          /* v8 ignore next */
          id_usuario_bodeguero: app.user?.id ?? '',
          nombre_proveedor: supplier,
          correo_proveedor: supplierEntity?.email || null,
          cantidad_solicitada: item.quantity,
          estado_solicitud: mapReplenishmentStatusToApi(status),
        });
      }
      await loadReplenishments();
    } catch (error) {
      console.warn('[glacial] No se pudo crear la solicitud de reabastecimiento', error);
    }
  })();

  return { success: true, requiresApproval };
}

function mapReplenishmentStatusToApi(status: ReplenishmentStatus): string {
  return status;
}

export function updateReplenishmentStatus(id: string, status: ReplenishmentStatus) {
  app.replenishments = app.replenishments.map((request) =>
    request.id === id ? { ...request, status } : request,
  );
  if (!isUuid(id)) return;
  void commercialApi
    .updateReplenishment(id, { estado_solicitud: mapReplenishmentStatusToApi(status) })
    .then(() => loadReplenishments())
    .catch((error) => {
      console.warn('[glacial] No se pudo actualizar la solicitud', error);
      void loadReplenishments();
    });
}

/* ------------------------------------------------------------------ */
/* Proveedores                                                         */
/* ------------------------------------------------------------------ */

export function addSupplier(s: Omit<Supplier, 'id'>) {
  const tempId = `sup${Date.now()}`;
  app.suppliers = [...app.suppliers, { ...s, id: tempId }];

  const { nombres, apellidos } = splitName(s.name);
  const identification = (s.ruc || `SUP-${Date.now()}`).slice(0, 20);

  void (async () => {
    try {
      const person = await authApi.createPerson({
        identificacion: identification,
        nombres: nombres.slice(0, 100),
        apellidos: apellidos.slice(0, 100),
        correo: s.email || null,
        telefono: s.phone || null,
        direccion: s.address || null,
      });
      await commercialApi.createSupplier({
        id_persona: person.id_persona,
        ruc_proveedor: s.ruc || person.identificacion,
      });
      await loadSuppliers();
    } catch (error) {
      console.warn('[glacial] No se pudo guardar el proveedor en el servicio comercial', error);
    }
  })();
}

export function updateSupplier(id: string, updates: Partial<Supplier>) {
  const current = app.suppliers.find((s) => s.id === id);
  app.suppliers = app.suppliers.map((s) => (s.id === id ? { ...s, ...updates } : s));
  if (!current || !isUuid(id)) return;

  void (async () => {
    try {
      if (current.personaId) {
        const { nombres, apellidos } = splitName(updates.name ?? current.name);
        await authApi.updatePerson(current.personaId, {
          identificacion: (updates.ruc ?? current.ruc).slice(0, 20),
          nombres: nombres.slice(0, 100),
          apellidos: apellidos.slice(0, 100),
          correo: updates.email ?? current.email,
          telefono: updates.phone ?? current.phone,
          direccion: updates.address ?? current.address,
        });
      }
      await commercialApi.updateSupplier(id, { ruc_proveedor: updates.ruc ?? current.ruc });
      await loadSuppliers();
    } catch (error) {
      console.warn('[glacial] No se pudo actualizar el proveedor', error);
      void loadSuppliers();
    }
  })();
}

export function deleteSupplier(id: string) {
  app.suppliers = app.suppliers.filter((s) => s.id !== id);
  if (!isUuid(id)) return;
  void commercialApi
    .deleteSupplier(id)
    .then(() => loadSuppliers())
    .catch((error) => {
      console.warn('[glacial] No se pudo eliminar el proveedor', error);
      void loadSuppliers();
    });
}

/* ------------------------------------------------------------------ */
/* Configuración local (sin endpoint en los microservicios)            */
/* ------------------------------------------------------------------ */

export function updateConfig(updates: Partial<GlobalConfig>) {
  const previous = { ...app.config };
  app.config = { ...app.config, ...updates };
  if (updates.approvalThreshold !== undefined) {
    addAuditLog({
      user: app.profile?.full_name ?? 'Usuario',
      action: 'Cambio de configuracion global',
      entity: 'Umbral de aprobacion de compras',
      oldValue: `$${previous.approvalThreshold}`,
      newValue: `$${updates.approvalThreshold}`,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Notificaciones                                                      */
/* ------------------------------------------------------------------ */

export async function pushNotification(
  n: Omit<NotificationItem, 'id' | 'user_id' | 'is_read' | 'created_at'>,
) {
  if (!app.user) return;
  const optimistic: NotificationItem = {
    id: `n${Date.now()}`,
    user_id: app.user.id,
    title: n.title,
    message: n.message,
    category: n.category,
    priority: n.priority,
    is_read: false,
    created_at: new Date().toISOString(),
  };
  app.notifications = [optimistic, ...app.notifications];

  try {
    await commercialApi.createNotification({
      id_usuario: app.user.id,
      tipo_destinatario: 'CLIENTE',
      mensaje: n.message,
      estado_envio: 'ENVIADO',
    });
    await loadNotifications();
  } catch (error) {
    console.warn('[glacial] No se pudo enviar la notificación al servicio comercial', error);
  }
}

export async function markNotificationRead(id: string) {
  app.notifications = app.notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n));
  if (!isUuid(id)) return;
  try {
    await commercialApi.updateNotification(id, { estado_envio: 'LEIDA' });
  } catch (error) {
    console.warn('[glacial] No se pudo marcar la notificación como leída', error);
  }
}

export async function markAllNotificationsRead() {
  const unread = app.notifications.filter((n) => !n.is_read && isUuid(n.id));
  app.notifications = app.notifications.map((n) => ({ ...n, is_read: true }));
  await Promise.allSettled(
    unread.map((n) => commercialApi.updateNotification(n.id, { estado_envio: 'LEIDA' })),
  );
}

export type { MovementType };
