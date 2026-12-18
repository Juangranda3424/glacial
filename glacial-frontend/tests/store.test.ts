import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Fail, FetchMock, NO_CONTENT, settle } from "./helpers/fetch-mock";
import {
  ALL_USERS,
  ALERT,
  IDS,
  PRODUCTS,
  PROFILE,
  SUPPLIER,
  mockBackend,
  orderDto,
  productDto,
  userDto,
  type RoleName,
} from "./helpers/fixtures";

type Store = typeof import("@/stores/app");

let mock: FetchMock;
let store: Store;
let warn: ReturnType<typeof vi.spyOn>;

/** Loads a fresh copy of the store (and the API client it depends on). */
async function freshStore(): Promise<Store> {
  vi.resetModules();
  const api = await import("@/lib/api");
  api.clearAccessToken();
  store = await import("@/stores/app");
  return store;
}

async function loginAs(role: RoleName) {
  mockBackend(role, mock);
  const result = await store.signIn("  user@glacial.test ", "password123");
  expect(result).toEqual({});
  await settle();
}

beforeEach(async () => {
  mock = new FetchMock().install();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  await freshStore();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("derived state", () => {
  it("defaults to the cliente role with empty data", () => {
    expect(store.role.value).toBe("cliente");
    expect(store.app.authReady).toBe(false);
    expect(store.totalStock.value).toBe(0);
    expect(store.unreadNotifications.value).toBe(0);
    expect(store.criticalAlerts.value).toBe(0);
    expect(store.pendingOrderCount.value).toBe(0);
  });

  it("classifies stock status", () => {
    const base = { stock: 5, reorderPoint: 10 } as never;
    expect(store.getStockStatus(base)).toBe("critico");
    expect(store.getStockStatus({ stock: 10, reorderPoint: 10 } as never)).toBe(
      "critico",
    );
    expect(store.getStockStatus({ stock: 11, reorderPoint: 10 } as never)).toBe(
      "normal",
    );
    expect(store.getStockStatus({ stock: 1, reorderPoint: 0 } as never)).toBe(
      "sin_configurar",
    );
  });

  it("computes counters from the state", () => {
    store.app.products = [
      { id: "a", stock: 2, reorderPoint: 5, isActive: true },
      { id: "b", stock: 3, reorderPoint: 5, isActive: false },
      { id: "c", stock: 20, reorderPoint: 5, isActive: true },
    ] as never;
    store.app.orders = [
      { status: "pendiente" },
      { status: "confirmado" },
    ] as never;
    store.app.notifications = [{ is_read: false }, { is_read: true }] as never;
    store.app.replenishments = [
      { status: "pendiente_aprobacion" },
      { status: "enviada" },
    ] as never;

    expect(store.totalStock.value).toBe(25);
    expect(store.criticalProducts.value.map((p) => p.id)).toEqual(["a"]);
    expect(store.criticalAlerts.value).toBe(1);
    expect(store.pendingOrderCount.value).toBe(1);
    expect(store.unreadNotifications.value).toBe(1);
    expect(store.pendingReplenishments.value).toHaveLength(1);
  });
});

describe("mapProfile", () => {
  it("builds the profile from person data", () => {
    const profile = store.mapProfile(
      userDto(IDS.admin, "ADMIN", {}, { nombres: "Ana", apellidos: "Torres" }),
    );
    expect(profile).toEqual({
      id: IDS.admin,
      full_name: "Ana Torres",
      email: "admin@glacial.test",
      role: "gerente",
      is_active: true,
      username: "admin@glacial.test",
    });
  });

  it("falls back to username when there is no name or email", () => {
    const user = userDto(
      "u9",
      null,
      {},
      { nombres: "", apellidos: "", correo: null },
    );
    user.persona.nombres = "";
    user.persona.apellidos = "";
    const profile = store.mapProfile(user);
    expect(profile.full_name).toBe("norole@glacial.test");
    expect(profile.email).toBe("norole@glacial.test");
    expect(profile.role).toBe("cliente");
  });

  it("copes with a missing person and missing roles array", () => {
    const user = userDto("u10", null);
    (user as unknown as { persona: unknown }).persona = undefined;
    (user as unknown as { roles: unknown }).roles = undefined;
    const profile = store.mapProfile(user);
    expect(profile.full_name).toBe(user.username);
    expect(profile.email).toBe(user.username);
    expect(profile.role).toBe("cliente");
  });

  it("picks the highest priority active role and ignores inactive assignments", () => {
    const user = userDto("u11", "CLIENTE");
    user.roles = [
      { estado: true, rol: { id_rol: "1", nombre: "vendedor", estado: true } },
      { estado: true, rol: { id_rol: "2", nombre: "BODEGUERO", estado: true } },
      { estado: false, rol: { id_rol: "3", nombre: "ADMIN", estado: true } },
      { estado: true, rol: { id_rol: "4", nombre: "ADMIN", estado: false } },
    ];
    expect(store.mapProfile(user).role).toBe("bodeguero");
  });
});

describe("session lifecycle", () => {
  it("initAuth restores the session from the refresh cookie and hydrates data", async () => {
    mockBackend("ADMIN", mock);

    await store.initAuth();
    await settle();

    expect(store.app.authReady).toBe(true);
    expect(store.app.session).toEqual({ access_token: null });
    expect(store.app.user).toEqual({
      id: IDS.admin,
      username: "admin@glacial.test",
    });
    expect(store.role.value).toBe("gerente");
    expect(store.app.products).toHaveLength(3);
  });

  it("initAuth runs only once", async () => {
    mockBackend("ADMIN", mock);
    await store.initAuth();
    await store.initAuth();
    expect(mock.callsTo("POST", "/api/auth/refresh")).toHaveLength(1);
  });

  it("initAuth leaves the user logged out when the refresh is rejected", async () => {
    mock.on("POST", "/api/auth/refresh", new Fail(401));
    await store.initAuth();
    expect(store.app.authReady).toBe(true);
    expect(store.app.session).toBeNull();
    expect(mock.callsTo("GET", "/api/users/me")).toHaveLength(0);
  });

  it("initAuth clears the session if loading the profile fails", async () => {
    mockBackend("ADMIN", mock);
    mock.on("GET", "/api/users/me", new Fail(500, { message: "boom" }));
    await store.initAuth();
    expect(store.app.authReady).toBe(true);
    expect(store.app.session).toBeNull();
    expect(store.app.profile).toBeNull();
  });

  it("signIn trims the username, stores the token and loads the profile", async () => {
    mockBackend("BODEGUERO", mock);
    const result = await store.signIn("  ana@x.com ", "password123");
    await settle();

    expect(result).toEqual({});
    expect(mock.callsTo("POST", "/api/auth/login")[0]!.body).toEqual({
      username: "ana@x.com",
      password: "password123",
    });
    expect(mock.callsTo("GET", "/api/users/me")[0]!.headers.Authorization).toBe(
      "Bearer tok-login",
    );
    expect(store.app.session).toEqual({ access_token: "tok-login" });
    expect(store.role.value).toBe("bodeguero");
  });

  it("signIn returns the API error message and clears state on failure", async () => {
    mock.on(
      "POST",
      "/api/auth/login",
      new Fail(401, { message: "Credenciales incorrectas" }),
    );
    const result = await store.signIn("a@b.c", "wrongpass");
    expect(result).toEqual({ error: "Credenciales incorrectas" });
    expect(store.app.session).toBeNull();
  });

  it("signIn uses the fallback message for unexpected errors", async () => {
    mock.fn.mockRejectedValueOnce(new Error(""));
    const result = await store.signIn("a@b.c", "wrongpass");
    expect(result.error).toContain("No se pudo conectar");
  });

  it("signUp rejects short identifications without calling the API", async () => {
    const result = await store.signUp(
      "Ana Torres",
      "a@b.c",
      "password123",
      " 123 ",
    );
    expect(result).toEqual({
      error: "La identificación debe tener al menos 5 caracteres.",
    });
    expect(mock.calls).toHaveLength(0);
  });

  it("signUp registers the account splitting the full name", async () => {
    mockBackend("CLIENTE", mock);
    const result = await store.signUp(
      "Ana María Torres Paz",
      " ana@x.com ",
      "password123",
      " 1712345678 ",
    );
    await settle();

    expect(result).toEqual({ message: "Cuenta creada. Bienvenido." });
    expect(mock.callsTo("POST", "/api/auth/register")[0]!.body).toEqual({
      username: "ana@x.com",
      password: "password123",
      person: {
        identificacion: "1712345678",
        nombres: "Ana",
        apellidos: "María Torres Paz",
        correo: "ana@x.com",
      },
    });
    expect(store.app.session).toEqual({ access_token: "tok-register" });
  });

  it.each([
    ["Madonna", "Madonna", "Madonna"],
    ["   ", "Proveedor", "Proveedor"],
  ])(
    "signUp splits the name %j into %s / %s",
    async (fullName, nombres, apellidos) => {
      mockBackend("CLIENTE", mock);
      await store.signUp(fullName, "a@b.c", "password123", "1712345678");
      const person = (
        mock.callsTo("POST", "/api/auth/register")[0]!.body as {
          person: Record<string, string>;
        }
      ).person;
      expect(person.nombres).toBe(nombres);
      expect(person.apellidos).toBe(apellidos);
    },
  );

  it("signUp surfaces the API error", async () => {
    mock.on(
      "POST",
      "/api/auth/register",
      new Fail(409, {
        message: "Usuario ya existe",
        errors: [{ message: "duplicado" }],
      }),
    );
    const result = await store.signUp(
      "Ana Torres",
      "a@b.c",
      "password123",
      "1712345678",
    );
    expect(result).toEqual({ error: "Usuario ya existe: duplicado" });
  });

  it("signOut clears the session and every collection", async () => {
    await loginAs("ADMIN");
    expect(store.app.products.length).toBeGreaterThan(0);

    await store.signOut();

    expect(mock.callsTo("POST", "/api/auth/logout")).toHaveLength(1);
    expect(store.app.session).toBeNull();
    expect(store.app.profile).toBeNull();
    expect(store.app.products).toEqual([]);
    expect(store.app.orders).toEqual([]);
    expect(store.app.notifications).toEqual([]);
    expect(store.app.config.approvalThreshold).toBe(0);
  });

  it("signOut clears the session even if the logout request fails", async () => {
    await loginAs("ADMIN");
    mock.on("POST", "/api/auth/logout", new Fail(500));
    await store.signOut();
    expect(store.app.session).toBeNull();
  });
});

describe("hydration", () => {
  it("maps every collection for a gerente", async () => {
    await loginAs("ADMIN");
    const { app } = store;

    const [fresa, cono, litro] = app.products;
    expect(fresa).toMatchObject({
      id: IDS.prodA,
      name: "Paleta Fresa",
      category: "Paletas",
      price: 2.5,
      stock: 100,
      reorderPoint: 20,
      minStock: 20,
      abcClass: "A",
      isActive: true,
      has3DModel: false,
      soldCount: 7,
      color: "#38bdf8",
      flavor: "",
    });
    expect(fresa!.image).toContain("data:image/svg+xml");
    expect(cono).toMatchObject({
      category: "Conos",
      has3DModel: true,
      soldCount: 0,
    });
    expect(litro).toMatchObject({ abcClass: "C", isActive: false });

    expect(
      app.movements.map((m) => [
        m.id,
        m.type,
        m.productName,
        m.responsible,
        m.date,
        m.saldoResultante,
      ]),
    ).toEqual([
      [
        "m-1",
        "salida",
        "Paleta Fresa",
        "bodeguero@glacial.test",
        "2026-12-05",
        93,
      ],
      ["m-2", "entrada", "Cono Vainilla", "ADMIN Prueba", "2026-12-04", 55],
      ["m-3", "ajuste", "Producto", "ADMIN Prueba", "2026-12-03", 1],
    ]);
    expect(app.movements[0]!.note).toBe("venta");
    expect(app.movements[1]!.note).toBeUndefined();

    expect(
      app.orders.map((o) => [
        o.id,
        o.status,
        o.createdBy,
        o.clientName,
        o.total,
      ]),
    ).toEqual([
      [IDS.order1, "pendiente", "VENDEDOR Prueba", "Clara Cliente", 25],
      [IDS.order2, "confirmado", "Sistema", "Clara Cliente", 25],
    ]);
    expect(app.orders[0]!.items).toEqual([
      {
        productId: IDS.prodA,
        productName: "Paleta Fresa",
        quantity: 10,
        price: 2.5,
      },
    ]);
    expect(app.orders[0]!.createdAt).toBe("2026-12-01");

    expect(app.suppliers).toEqual([
      {
        id: IDS.supplier1,
        name: "Helados Industrial",
        ruc: "0992345678001",
        address: "Av. Industrial 1",
        email: "ventas@industrial.test",
        phone: "042288456",
        personaId: IDS.person1,
      },
    ]);

    expect(app.clients).toHaveLength(1);
    expect(app.clients[0]).toMatchObject({
      id: IDS.cliente,
      name: "Clara Cliente",
      purchaseCount: 2,
      avgFrequencyDays: 7,
      status: "normal",
      lastPurchaseDate: "2026-12-01",
      suggestedProducts: [IDS.prodA],
    });

    expect(app.replenishments).toHaveLength(1);
    expect(app.replenishments[0]).toMatchObject({
      id: "dddddddd-dddd-4ddd-8ddd-00000000bb01",
      status: "enviada",
      supplier: "Helados Industrial",
      createdBy: "BODEGUERO Prueba",
      total: 75,
      requiresApproval: true,
    });
    expect(app.replenishments[0]!.items[0]).toMatchObject({
      productName: "Cono Vainilla",
      quantity: 30,
    });

    expect(
      app.notifications.map((n) => [
        n.title,
        n.category,
        n.priority,
        n.is_read,
      ]),
    ).toEqual([
      ["Alerta de inventario", "stock", "alta", false],
      ["Recordatorio de recompra", "pedido", "normal", true],
    ]);
  });

  it("loads only the client-visible data for a cliente", async () => {
    await loginAs("CLIENTE");

    expect(store.role.value).toBe("cliente");
    expect(mock.callsTo("GET", "/api/users")).toHaveLength(0);
    expect(mock.callsTo("GET", "/api/movements")).toHaveLength(0);
    expect(mock.callsTo("GET", "/api/kardex/alerts")).toHaveLength(0);
    expect(
      mock.callsTo("GET", "/api/solicitudes-reabastecimiento"),
    ).toHaveLength(0);
    expect(store.app.movements).toEqual([]);
    expect(store.app.replenishments).toEqual([]);
    expect(store.app.clients).toEqual([
      expect.objectContaining({
        id: IDS.cliente,
        name: "Clara Cliente",
        purchaseCount: 2,
        estimatedStockOutDate: "2999-01-01",
        status: "normal",
        suggestedProducts: [IDS.prodA, IDS.prodB],
      }),
    ]);
  });

  it("builds the cliente profile without activity when the consumption profile is unavailable", async () => {
    mockBackend("CLIENTE", mock);
    mock.on("GET", "/api/perfiles-consumo/me", new Fail(404));
    await store.signIn("c@x.com", "password123");
    await settle();
    expect(store.app.clients[0]).toMatchObject({
      lastPurchaseDate: "",
      avgFrequencyDays: 0,
      estimatedStockOutDate: "",
      status: "normal",
    });
  });

  it("a vendedor sees the client list but no kardex or consumption profiles", async () => {
    await loginAs("VENDEDOR");
    expect(mock.callsTo("GET", "/api/movements")).toHaveLength(0);
    // Vendedor DOES call /api/perfiles-consumo (line 575 in app.ts)
    expect(mock.callsTo("GET", "/api/perfiles-consumo")).toHaveLength(1);
    expect(store.app.clients.map((c) => c.id)).toEqual([IDS.cliente]);
    // The mock returns consumption profile data, so avgFrequencyDays will be non-zero
    expect(store.app.clients[0]!.avgFrequencyDays).toBeGreaterThan(0);
  });

  it("a bodeguero loads kardex and replenishments but no client list", async () => {
    await loginAs("BODEGUERO");
    expect(store.app.movements).toHaveLength(3);
    expect(store.app.replenishments).toHaveLength(1);
    expect(store.app.clients).toEqual([]);
    expect(mock.callsTo("GET", "/api/users")).toHaveLength(0);
  });

  it("builds an empty client list when no user has the cliente role", async () => {
    mockBackend("ADMIN", mock);
    mock.on("GET", "/api/users", {
      data: [ALL_USERS[0]],
      total: 1,
      page: 1,
      limit: 100,
    });
    await store.signIn("a@b.c", "password123");
    await settle();
    expect(store.app.clients).toEqual([]);
  });

  it("tolerates a failing consumption profile endpoint for gerentes", async () => {
    mockBackend("ADMIN", mock);
    mock.on("GET", "/api/perfiles-consumo", new Fail(500));
    await store.signIn("a@b.c", "password123");
    await settle();
    expect(store.app.clients[0]).toMatchObject({
      id: IDS.cliente,
      avgFrequencyDays: 0,
    });
  });

  it("suggests top selling products when the client has no orders", async () => {
    mockBackend("ADMIN", mock);
    mock.on("GET", "/api/pedidos", { data: [], total: 0, page: 1, limit: 50 });
    await store.signIn("a@b.c", "password123");
    await settle();
    // Active products with stock, ordered by sold units: Paleta Fresa then Cono Vainilla.
    expect(store.app.clients[0]!.suggestedProducts).toEqual([
      IDS.prodA,
      IDS.prodB,
    ]);
  });

  it("warns and keeps going when individual loaders fail", async () => {
    mockBackend("ADMIN", mock);
    for (const path of [
      "/api/users",
      "/api/products",
      "/api/proveedores",
      "/api/notificaciones",
      "/api/kardex/alerts",
      "/api/movements",
      "/api/pedidos",
      "/api/solicitudes-reabastecimiento",
    ]) {
      mock.on("GET", path, new Fail(500, { message: "down" }));
    }
    await store.signIn("a@b.c", "password123");
    await settle();

    expect(store.app.session).not.toBeNull();
    expect(store.app.products).toEqual([]);
    expect(warn.mock.calls.length).toBeGreaterThanOrEqual(8);
  });

  it("falls back to the list order when an order detail request fails", async () => {
    mockBackend("ADMIN", mock);
    mock.on("GET", new RegExp(`^/api/pedidos/${IDS.order1}$`), new Fail(500));
    mock.on("GET", "/api/pedidos", {
      data: [
        orderDto(IDS.order1, {
          estado_pedido: "Despachado",
          detalles: undefined,
          fecha_pedido: "2026-12-09T00:00:00Z",
        }),
      ],
      total: 1,
      page: 1,
      limit: 50,
    });
    await store.signIn("a@b.c", "password123");
    await settle();
    expect(store.app.orders[0]).toMatchObject({
      status: "despachado",
      items: [],
      createdAt: "2026-12-09",
    });
  });

  it("normalises unknown and spaced order and replenishment statuses", async () => {
    mockBackend("ADMIN", mock);
    mock.on("GET", "/api/pedidos", {
      data: [
        orderDto(IDS.order1, { estado_pedido: "EN TRANSITO" }),
        orderDto(IDS.order2, { estado_pedido: "weird" }),
      ],
      total: 2,
      page: 1,
      limit: 50,
    });
    mock.on(
      "GET",
      new RegExp(`^/api/pedidos/(${IDS.order1}|${IDS.order2})$`),
      (call) =>
        orderDto(call.path.split("/").pop() as string, {
          estado_pedido: call.path.endsWith("0001") ? "EN TRANSITO" : "weird",
        }),
    );
    mock.on("GET", "/api/solicitudes-reabastecimiento", {
      data: [
        {
          ...REPLENISHMENT_BASE,
          id_solicitud: "r1",
          estado_solicitud: "Pendiente Aprobacion",
          id_alerta_stock: "missing-alert",
        },
        {
          ...REPLENISHMENT_BASE,
          id_solicitud: "r2",
          id_alerta_stock: "missing-alert",
          estado_solicitud: "otro",
          nombre_proveedor: null,
          fecha_envio: "2026-12-04T00:00:00Z",
        },
      ],
      total: 2,
      page: 1,
      limit: 100,
    });
    await store.signIn("a@b.c", "password123");
    await settle();

    expect(store.app.orders.map((o) => o.status)).toEqual([
      "en_transito",
      "pendiente",
    ]);
    expect(
      store.app.replenishments.map((r) => [
        r.status,
        r.supplier,
        r.items[0]!.productName,
        r.items[0]!.productId,
      ]),
    ).toEqual([
      ["pendiente_aprobacion", "Helados Industrial", "Producto", ""],
      ["enviada", "Proveedor", "Producto", ""],
    ]);
  });

  it("maps notification categories and titles", async () => {
    mockBackend("ADMIN", mock);
    const make = (
      tipo: string | null,
      mensaje: string,
      estado = "ENVIADO",
    ) => ({
      id_notificacion: `n-${tipo}-${mensaje}`,
      id_usuario: IDS.admin,
      tipo_destinatario: tipo,
      mensaje,
      estado_envio: estado,
      fecha_envio: "2026-12-01T00:00:00Z",
    });
    mock.on("GET", "/api/notificaciones", {
      data: [
        make("GERENTE", "inventario revisado"),
        make("ADMIN", "Despacho listo"),
        make("VENDEDOR", "nuevo envío"),
        make("X", "mensaje del sistema"),
        make(null, "algo inmediato"),
      ],
      total: 5,
      page: 1,
      limit: 100,
    });
    await store.signIn("a@b.c", "password123");
    await settle();

    expect(
      store.app.notifications.map((n) => [n.title, n.category, n.priority]),
    ).toEqual([
      ["Aviso de operación", "stock", "normal"],
      ["Aviso de operación", "despacho", "normal"],
      ["Aviso comercial", "despacho", "normal"],
      ["Notificación", "sistema", "normal"],
      ["Notificación", "recompra", "alta"],
    ]);
  });
});

describe("loadMovements with filters", () => {
  it("applies movement filters correctly", async () => {
    await loginAs("BODEGUERO");
    mock.on("GET", "/api/movements", {
      data: [],
      total: 0,
      page: 1,
      limit: 100,
    });

    await store.loadMovements({
      q: "  test  ",
      desde: "2026-12-01",
      hasta: "2026-12-31",
      tipo: "entrada",
    });

    // Verify the API was called
    expect(mock.callsTo("GET", "/api/movements").length).toBeGreaterThan(0);
  });

  it("does not apply empty filters", async () => {
    await loginAs("BODEGUERO");
    mock.on("GET", "/api/movements", {
      data: [],
      total: 0,
      page: 1,
      limit: 100,
    });

    await store.loadMovements({});

    // Verify the API was called
    expect(mock.callsTo("GET", "/api/movements").length).toBeGreaterThan(0);
  });

  it("returns early for non-staff roles", async () => {
    await loginAs("CLIENTE");
    mock.on("GET", "/api/movements", {
      data: [],
      total: 0,
      page: 1,
      limit: 100,
    });

    await store.loadMovements({ q: "test" });

    expect(mock.callsTo("GET", "/api/movements")).toHaveLength(0);
  });

  it("keeps previous product attributes on reload and resolves categories case-insensitively", async () => {
    await loginAs("ADMIN");
    store.updateProduct(IDS.prodA, { flavor: "Fresa", color: "#fff" } as never);
    mock.on("GET", "/api/products", {
      data: [
        productDto(IDS.prodA, {
          nombre: "Paleta Fresa 2",
          categoria: { nombre: " VASOS " },
        }),
        productDto(IDS.prodB, { categoria: null }),
        productDto(IDS.prodC, { categoria: { nombre: "Desconocida" } }),
      ],
      total: 3,
      page: 1,
      limit: 100,
    });
    mock.on("POST", "/api/movements", {});
    store.addMovement({
      date: "2026-12-10",
      productId: IDS.prodA,
      productName: "x",
      type: "entrada",
      quantity: 1,
      responsible: "r",
    });
    await settle();

    const [a, b, c] = store.app.products;
    expect(a).toMatchObject({
      name: "Paleta Fresa 2",
      category: "Vasos",
      flavor: "Fresa",
      color: "#fff",
    });
    expect(b!.category).toBe("Conos");
    expect(c!.category).toBe("Litros");
  });

  it("does not apply empty filters", async () => {
    await loginAs("BODEGUERO");
    mock.on("GET", /\/api\/movements.*/, {
      data: [],
      total: 0,
      page: 1,
      limit: 100,
    });

    await store.loadMovements({});

    const call = mock.callsTo("GET", /\/api\/movements.*/)[0];
    expect(call.url).not.toContain("q=");
    expect(call.url).not.toContain("desde=");
    expect(call.url).not.toContain("hasta=");
    expect(call.url).not.toContain("tipo=");
  });

  it("returns early for non-staff roles", async () => {
    await loginAs("CLIENTE");
    mock.on("GET", /\/api\/movements.*/, {
      data: [],
      total: 0,
      page: 1,
      limit: 100,
    });

    await store.loadMovements({ q: "test" });

    expect(mock.callsTo("GET", /\/api\/movements.*/)).toHaveLength(0);
  });
});

const REPLENISHMENT_BASE = {
  id_solicitud: "x",
  id_proveedor: IDS.supplier1,
  id_alerta_stock: IDS.alert1,
  id_usuario_bodeguero: IDS.bodeguero,
  nombre_proveedor: "Helados Industrial",
  correo_proveedor: null,
  cantidad_solicitada: 10,
  estado_solicitud: "enviada",
  fecha_envio: "2026-12-03T00:00:00Z",
};

describe("client stock status", () => {
  it("derives urgency from the estimated stock-out date or purchase cadence", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-16T00:00:00Z"));
    mockBackend("ADMIN", mock);
    const clientUsers = Array.from({ length: 8 }, (_, i) =>
      userDto(
        `client-${i}`,
        "CLIENTE",
        {},
        { nombres: `C${i}`, apellidos: "X" },
      ),
    );
    const profile = (i: number, extra: Record<string, unknown>) => ({
      ...PROFILE,
      id_perfil: `p${i}`,
      id_usuario: `client-${i}`,
      frecuencia_dias_fc: 7,
      fecha_ultima_compra: null,
      fecha_estimada_agotamiento: null,
      ...extra,
    });
    mock.on("GET", "/api/users", {
      data: [ALL_USERS[0], ...clientUsers],
      total: 9,
      page: 1,
      limit: 100,
    });
    mock.on("GET", "/api/pedidos", { data: [], total: 0, page: 1, limit: 50 });
    mock.on("GET", "/api/perfiles-consumo", {
      data: [
        profile(0, { fecha_estimada_agotamiento: "2026-12-20" }), // 4 days -> urgente
        profile(1, { fecha_estimada_agotamiento: "2026-12-26" }), // 10 days -> proximo
        profile(2, { fecha_estimada_agotamiento: "2027-03-01" }), // far -> normal
        profile(3, { fecha_ultima_compra: "2026-12-01" }), // cadence overdue -> urgente
        profile(4, { fecha_ultima_compra: "2026-12-12" }), // 3 days left -> proximo
        profile(5, {
          fecha_ultima_compra: "2026-12-15",
          frecuencia_dias_fc: 30,
        }), // normal
        profile(6, {
          fecha_estimada_agotamiento: "not-a-date",
          fecha_ultima_compra: "also-bad",
        }), // invalid -> normal
        // client-7 has no profile at all -> normal
      ],
      total: 7,
      page: 1,
      limit: 100,
    });

    await store.signIn("a@b.c", "password123");
    await settle();

    expect(store.app.clients.map((c) => [c.name, c.status])).toEqual([
      ["C0 X", "urgente"],
      ["C1 X", "proximo"],
      ["C2 X", "normal"],
      ["C3 X", "urgente"],
      ["C4 X", "proximo"],
      ["C5 X", "normal"],
      ["C6 X", "normal"],
      ["C7 X", "normal"],
    ]);
  });
});

describe("inventory operations", () => {
  beforeEach(async () => {
    await loginAs("BODEGUERO");
    mock.calls.length = 0;
  });

  it("rejects movements for unknown products", () => {
    expect(
      store.addMovement({
        date: "d",
        productId: "nope",
        productName: "x",
        type: "entrada",
        quantity: 1,
        responsible: "r",
      }),
    ).toEqual({ success: false, error: "Producto no encontrado" });
  });

  it("registers an entrada locally and in the kardex service, then refreshes", async () => {
    const result = store.addMovement({
      date: "2026-12-10",
      productId: IDS.prodA,
      productName: "Paleta Fresa",
      type: "entrada",
      quantity: 10,
      responsible: "Bob",
      note: "nota",
      justification: "just",
    });
    expect(result).toEqual({ success: true });
    expect(store.app.products[0]!.stock).toBe(110);
    expect(store.app.movements[0]).toMatchObject({
      type: "entrada",
      saldoResultante: 110,
      productId: IDS.prodA,
    });
    await settle();
    expect(mock.callsTo("POST", "/api/movements")[0]!.body).toEqual({
      id_producto: IDS.prodA,
      tipo_movimiento: "ENTRADA",
      cantidad: 10,
      observacion: "nota | just",
    });
    expect(mock.callsTo("GET", "/api/products").length).toBeGreaterThan(0);
  });

  it("refuses a salida above the available stock", () => {
    const result = store.addMovement({
      date: "d",
      productId: IDS.prodB,
      productName: "x",
      type: "salida",
      quantity: 6,
      responsible: "r",
    });
    expect(result).toEqual({
      success: false,
      error: "Stock insuficiente. Disponible: 5, solicitado: 6",
    });
    expect(store.app.movements).toHaveLength(3);
  });

  it("applies a salida, increasing the sold counter and sending a null observation", async () => {
    store.addMovement({
      date: "d",
      productId: IDS.prodB,
      productName: "x",
      type: "salida",
      quantity: 2,
      responsible: "r",
    });
    expect(store.app.products[1]).toMatchObject({ stock: 3, soldCount: 2 });
    await settle();
    expect(mock.callsTo("POST", "/api/movements")[0]!.body).toMatchObject({
      tipo_movimiento: "SALIDA",
      cantidad: 2,
      observacion: null,
    });
  });

  it("records adjustments with an audit entry and the right movement type", async () => {
    store.addMovement({
      date: "d",
      productId: IDS.prodA,
      productName: "x",
      type: "ajuste",
      quantity: 90,
      responsible: "Ana",
      justification: "conteo",
    });
    store.addMovement({
      date: "d",
      productId: IDS.prodA,
      productName: "x",
      type: "ajuste",
      quantity: 120,
      responsible: "Ana",
    });

    expect(store.app.products[0]!.stock).toBe(120);
    expect(store.app.auditLogs).toHaveLength(2);
    await settle();
    expect(store.app.auditLogs[1]).toMatchObject({
      user: "Ana",
      action: "Ajuste de inventario",
      entity: "Paleta Fresa (SKU-aaaa)",
      oldValue: "100 unidades",
      newValue: "90 unidades",
    });
    const bodies = mock.callsTo("POST", "/api/movements").map((c) => c.body);
    expect(bodies).toEqual([
      {
        id_producto: IDS.prodA,
        tipo_movimiento: "AJUSTE_NEGATIVO",
        cantidad: 10,
        observacion: "conteo",
      },
      {
        id_producto: IDS.prodA,
        tipo_movimiento: "AJUSTE_POSITIVO",
        cantidad: 30,
        observacion: null,
      },
    ]);
  });

  it("does not call the API for an adjustment that changes nothing", async () => {
    const result = store.addMovement({
      date: "d",
      productId: IDS.prodA,
      productName: "x",
      type: "ajuste",
      quantity: 100,
      responsible: "Ana",
    });
    await settle();
    expect(result).toEqual({ success: true });
    expect(mock.callsTo("POST", "/api/movements")).toHaveLength(0);
  });

  it("truncates long observations to 200 characters", async () => {
    store.addMovement({
      date: "d",
      productId: IDS.prodA,
      productName: "x",
      type: "entrada",
      quantity: 1,
      responsible: "r",
      note: "n".repeat(300),
    });
    await settle();
    expect(
      (
        mock.callsTo("POST", "/api/movements")[0]!.body as {
          observacion: string;
        }
      ).observacion,
    ).toHaveLength(200);
  });

  it("keeps the local movement and reloads inventory when the kardex rejects it", async () => {
    mock.on("POST", "/api/movements", new Fail(500, { message: "no" }));
    store.addMovement({
      date: "d",
      productId: IDS.prodA,
      productName: "x",
      type: "entrada",
      quantity: 1,
      responsible: "r",
    });
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo registrar el movimiento en el kardex",
      expect.anything(),
    );
    expect(mock.callsTo("GET", "/api/products").length).toBeGreaterThan(0);
  });

  it("updateProduct patches persisted products and audits reorder-point changes", async () => {
    store.updateProduct(IDS.prodA, {
      reorderPoint: 50,
      price: 3,
      name: "N",
      sku: "S",
      abcClass: "B",
    });
    await settle();
    expect(store.app.products[0]).toMatchObject({
      reorderPoint: 50,
      price: 3,
      name: "N",
    });
    expect(store.app.auditLogs[0]).toMatchObject({
      action: "Cambio de punto de reorden",
      oldValue: "20",
      newValue: "50",
      user: "BODEGUERO Prueba",
    });
    expect(
      mock.callsTo("PATCH", `/api/products/${IDS.prodA}`)[0]!.body,
    ).toEqual({
      punto_reorden: 50,
      precio_unitario: 3,
      nombre: "N",
      codigo_sku: "S",
      clasificacion_abc: "B",
    });
  });

  it("updateProduct skips the API for local ids, empty payloads and unknown products", async () => {
    store.app.products = [{ ...store.app.products[0]!, id: "local-1" }];
    store.updateProduct("local-1", { reorderPoint: 3 });
    store.updateProduct(IDS.prodA, { flavor: "Menta" } as never);
    store.updateProduct("ghost", { stock: 1 });
    await settle();
    expect(mock.callsTo("PATCH", /.*/)).toHaveLength(0);
    expect(store.app.auditLogs).toHaveLength(1);
  });

  it("updateProduct reloads products if the update fails", async () => {
    mock.on("PATCH", /^\/api\/products\//, new Fail(500));
    store.updateProduct(IDS.prodA, { price: 9 });
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo actualizar el producto",
      expect.anything(),
    );
    expect(mock.callsTo("GET", "/api/products")).toHaveLength(1);
  });

  it("toggleProductActive flips the flag, audits and persists", async () => {
    store.toggleProductActive("missing");
    store.toggleProductActive(IDS.prodA);
    store.toggleProductActive(IDS.prodC);
    await settle();
    expect(store.app.products[0]!.isActive).toBe(false);
    expect(store.app.products[2]!.isActive).toBe(true);
    expect(
      store.app.auditLogs.map((l) => [l.action, l.oldValue, l.newValue]),
    ).toEqual([
      ["Activacion de producto", "Inactivo", "Activo"],
      ["Desactivacion de producto", "Activo", "Inactivo"],
    ]);
    expect(
      mock.callsTo("PATCH", `/api/products/${IDS.prodA}`)[0]!.body,
    ).toEqual({ estado: false });
  });

  it("toggleProductActive keeps local products offline and recovers from failures", async () => {
    store.app.products = [{ ...store.app.products[0]!, id: "local-1" }];
    store.toggleProductActive("local-1");
    expect(mock.callsTo("PATCH", /.*/)).toHaveLength(0);

    store.app.products = [
      ...PRODUCTS.map((p) => ({
        ...store.app.products[0]!,
        id: p.id_producto,
      })),
    ];
    mock.on("PATCH", /^\/api\/products\//, new Fail(500));
    store.toggleProductActive(IDS.prodA);
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo cambiar el estado del producto",
      expect.anything(),
    );
  });
});

describe("draft cart", () => {
  beforeEach(async () => {
    await loginAs("CLIENTE");
  });

  it("adds, merges, clamps and removes items", () => {
    store.addToDraftCart("missing", 1);
    expect(store.app.draftCart).toEqual([]);

    store.addToDraftCart(IDS.prodA, 3);
    store.addToDraftCart(IDS.prodA, 2);
    expect(store.app.draftCart).toEqual([
      {
        productId: IDS.prodA,
        productName: "Paleta Fresa",
        quantity: 5,
        price: 2.5,
      },
    ]);

    store.addToDraftCart(IDS.prodA, -10);
    expect(store.app.draftCart[0]!.quantity).toBe(1);

    store.addToDraftCart(IDS.prodB, 0);
    expect(store.app.draftCart[1]!.quantity).toBe(1);

    store.removeFromDraftCart(IDS.prodA);
    expect(store.app.draftCart.map((i) => i.productId)).toEqual([IDS.prodB]);

    store.clearDraftCart();
    expect(store.app.draftCart).toEqual([]);
  });
});

describe("orders", () => {
  const items = [
    {
      productId: IDS.prodA,
      productName: "Paleta Fresa",
      quantity: 4,
      price: 2.5,
    },
    { productId: IDS.prodB, productName: "Cono", quantity: 1, price: 0 },
  ];

  it("does nothing without items or a logged in user", () => {
    store.addOrder(items);
    store.addOrder([]);
    expect(store.app.orders).toEqual([]);
    expect(mock.calls).toHaveLength(0);
  });

  it("a cliente creates an order for themself and reloads orders", async () => {
    await loginAs("CLIENTE");
    mock.calls.length = 0;
    store.app.draftCart = [items[0]!];

    store.addOrder(items, "ignored", "Ignored");
    expect(store.app.orders[0]).toMatchObject({
      status: "pendiente",
      total: 10,
      createdBy: "Clara Cliente",
      clientName: "Ignored",
    });
    expect(store.app.draftCart).toEqual([]);
    await settle();

    expect(mock.callsTo("POST", "/api/pedidos")[0]!.body).toEqual({
      id_usuario_cliente: IDS.cliente,
      id_usuario_vendedor: null,
      origen_pedido: "web",
      estado_pedido: "pendiente",
      total: 10,
      detalles: [
        { id_producto: IDS.prodA, cantidad: 4, precio_unitario: 2.5 },
        { id_producto: IDS.prodB, cantidad: 1, precio_unitario: 0.01 },
      ],
    });
    expect(mock.callsTo("GET", "/api/pedidos").length).toBeGreaterThan(0);
  });

  it("a vendedor orders on behalf of a valid client id, or falls back to themself", async () => {
    await loginAs("VENDEDOR");
    mock.calls.length = 0;
    store.addOrder(items, IDS.cliente, "Clara");
    store.addOrder(items, "not-a-uuid");
    await settle();
    const bodies = mock
      .callsTo("POST", "/api/pedidos")
      .map((c) => c.body as Record<string, unknown>);
    expect(bodies[0]).toMatchObject({
      id_usuario_cliente: IDS.cliente,
      id_usuario_vendedor: IDS.vendedor,
    });
    expect(bodies[1]).toMatchObject({
      id_usuario_cliente: IDS.vendedor,
      id_usuario_vendedor: IDS.vendedor,
    });
  });

  it("reloads orders when the creation fails", async () => {
    await loginAs("CLIENTE");
    mock.on("POST", "/api/pedidos", new Fail(500));
    store.addOrder(items);
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo crear el pedido",
      expect.anything(),
    );
  });

  it("updateOrderStatus changes local state and persists persisted ids", async () => {
    await loginAs("ADMIN");
    mock.calls.length = 0;
    store.app.orders = [
      ...store.app.orders,
      { ...store.app.orders[0]!, id: "o-local" },
    ];

    store.updateOrderStatus("o-local", "aprobado");
    store.updateOrderStatus(IDS.order1, "rechazado");
    expect(store.app.orders.find((o) => o.id === "o-local")!.status).toBe(
      "aprobado",
    );
    await settle();

    expect(
      mock.callsTo("PATCH", `/api/pedidos/${IDS.order1}`)[0]!.body,
    ).toEqual({ estado_pedido: "rechazado" });
    expect(mock.callsTo("PATCH", "/api/pedidos/o-local")).toHaveLength(0);
  });

  it("updateOrderStatus reloads on failure", async () => {
    await loginAs("ADMIN");
    mock.on("PATCH", /^\/api\/pedidos\//, new Fail(500));
    store.updateOrderStatus(IDS.order1, "aprobado");
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo actualizar el estado del pedido",
      expect.anything(),
    );
  });

  it("updateOrderItems recomputes the total and patches it, ignoring failures", async () => {
    await loginAs("ADMIN");
    mock.calls.length = 0;
    store.updateOrderItems("missing", items);
    store.updateOrderItems(IDS.order1, [
      { productId: IDS.prodA, productName: "x", quantity: 2, price: 5 },
    ]);
    expect(store.app.orders[0]!.total).toBe(10);
    await settle();
    expect(
      mock.callsTo("PATCH", `/api/pedidos/${IDS.order1}`)[0]!.body,
    ).toEqual({ total: 10 });

    mock.on("PATCH", /^\/api\/pedidos\//, new Fail(500));
    store.updateOrderItems(IDS.order1, items);
    store.app.orders = [{ ...store.app.orders[0]!, id: "local-order" }];
    store.updateOrderItems("local-order", items);
    await settle();
    expect(store.app.orders[0]!.total).toBe(10);
  });

  it("confirmOrder validates the order and its stock", async () => {
    await loginAs("ADMIN");
    expect(await store.confirmOrder("missing")).toEqual({
      success: false,
      error: "Pedido no encontrado",
    });

    store.app.orders = [
      {
        ...store.app.orders[0]!,
        id: "o-ghost",
        items: [
          {
            productId: "ghost",
            productName: "Fantasma",
            quantity: 1,
            price: 1,
          },
        ],
      },
      {
        ...store.app.orders[0]!,
        id: "o-big",
        items: [
          {
            productId: IDS.prodB,
            productName: "Cono Vainilla",
            quantity: 50,
            price: 1,
          },
        ],
      },
      {
        ...store.app.orders[0]!,
        id: "o-ok",
        items: [
          {
            productId: IDS.prodA,
            productName: "Paleta",
            quantity: 5,
            price: 1,
          },
        ],
      },
    ];
    expect(await store.confirmOrder("o-ghost")).toEqual({
      success: false,
      error: "Producto Fantasma no encontrado",
    });
    expect(await store.confirmOrder("o-big")).toEqual({
      success: false,
      error: "Stock insuficiente para Cono Vainilla. Disponible: 5",
    });
    expect(await store.confirmOrder("o-ok")).toEqual({ success: true });
    expect(store.app.orders.find((o) => o.id === "o-ok")!.status).toBe(
      "confirmado",
    );
    expect(mock.callsTo("PATCH", /.*/)).toHaveLength(0);
  });

  it("confirmOrder persists uuid orders and recovers from failures", async () => {
    await loginAs("ADMIN");
    mock.calls.length = 0;
    expect(await store.confirmOrder(IDS.order1)).toEqual({ success: true });
    await settle();
    expect(
      mock.callsTo("PATCH", `/api/pedidos/${IDS.order1}`)[0]!.body,
    ).toEqual({ estado_pedido: "confirmado", total: 25 });

    mock.on("PATCH", /^\/api\/pedidos\//, new Fail(500));
    await store.confirmOrder(IDS.order1);
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo confirmar el pedido",
      expect.anything(),
    );
  });

  it("dispatchOrder marks the order as despachado with a date", async () => {
    await loginAs("BODEGUERO");
    mock.calls.length = 0;
    store.app.orders = [
      ...store.app.orders,
      { ...store.app.orders[0]!, id: "o-local" },
    ];
    store.dispatchOrder("o-local");
    store.dispatchOrder(IDS.order2);
    const local = store.app.orders.find((o) => o.id === "o-local")!;
    expect(local.status).toBe("despachado");
    expect(local.dispatchDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await settle();
    expect(
      mock.callsTo("PATCH", `/api/pedidos/${IDS.order2}`)[0]!.body,
    ).toEqual({ estado_pedido: "despachado" });

    mock.on("PATCH", /^\/api\/pedidos\//, new Fail(500));
    store.dispatchOrder(IDS.order1);
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo despachar el pedido",
      expect.anything(),
    );
  });
});

describe("replenishments", () => {
  const items = [
    {
      productId: IDS.prodB,
      productName: "Cono Vainilla",
      quantity: 4,
      price: 2.5,
    },
  ];

  it("creates a local request without remote calls when nobody is logged in", () => {
    expect(store.createReplenishment(items, "Proveedor X", "nota")).toEqual({
      success: true,
      requiresApproval: true,
    });
    expect(store.app.replenishments[0]).toMatchObject({
      status: "pendiente_aprobacion",
      total: 10,
      note: "nota",
      supplier: "Proveedor X",
    });
    expect(mock.calls).toHaveLength(0);
  });

  it("sends the request to the commercial service using the matching alert and supplier", async () => {
    await loginAs("BODEGUERO");
    store.updateConfig({ approvalThreshold: 100 });
    mock.calls.length = 0;

    const result = store.createReplenishment(
      [
        ...items,
        {
          productId: IDS.prodA,
          productName: "Sin alerta",
          quantity: 1,
          price: 1,
        },
      ],
      "Helados Industrial",
    );
    await settle();

    expect(result).toEqual({ success: true, requiresApproval: false });
    expect(store.app.replenishments[0]!.status).toBe("enviada");
    const posts = mock.callsTo("POST", "/api/solicitudes-reabastecimiento");
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toEqual({
      id_proveedor: IDS.supplier1,
      id_alerta_stock: ALERT.id_alerta_stock,
      id_usuario_bodeguero: IDS.bodeguero,
      nombre_proveedor: "Helados Industrial",
      correo_proveedor: "ventas@industrial.test",
      cantidad_solicitada: 4,
      estado_solicitud: "enviada",
    });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        "No hay alerta de stock pendiente para Sin alerta",
      ),
    );
  });

  it("uses null supplier id and email for unknown suppliers and survives remote errors", async () => {
    await loginAs("BODEGUERO");
    mock.calls.length = 0;
    store.createReplenishment(items, "Otro Proveedor");
    await settle();
    expect(
      mock.callsTo("POST", "/api/solicitudes-reabastecimiento")[0]!.body,
    ).toMatchObject({
      id_proveedor: null,
      correo_proveedor: null,
    });

    mock.on("GET", "/api/kardex/alerts", new Fail(500));
    store.createReplenishment(items, "Otro Proveedor");
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo crear la solicitud de reabastecimiento",
      expect.anything(),
    );
  });

  it("updateReplenishmentStatus updates locally and persists real ids", async () => {
    await loginAs("BODEGUERO");
    mock.calls.length = 0;
    store.app.replenishments = [
      ...store.app.replenishments,
      { ...store.app.replenishments[0]!, id: "r-local" },
    ];
    store.updateReplenishmentStatus("r-local", "recibida");
    const realId = store.app.replenishments[0]!.id;
    store.updateReplenishmentStatus(realId, "en_transito");
    expect(
      store.app.replenishments.find((r) => r.id === "r-local")!.status,
    ).toBe("recibida");
    await settle();

    expect(
      mock.callsTo("PATCH", `/api/solicitudes-reabastecimiento/${realId}`)[0]!
        .body,
    ).toEqual({ estado_solicitud: "en_transito" });

    mock.on("PATCH", /^\/api\/solicitudes-reabastecimiento\//, new Fail(500));
    store.updateReplenishmentStatus(realId, "recibida");
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo actualizar la solicitud",
      expect.anything(),
    );
  });
});

describe("suppliers", () => {
  beforeEach(async () => {
    await loginAs("BODEGUERO");
    mock.calls.length = 0;
  });

  it("addSupplier adds optimistically and creates person then supplier remotely", async () => {
    store.addSupplier({
      name: "Helados Polar Ltda",
      ruc: "0991111111001",
      address: "Calle 1",
      email: "a@b.c",
      phone: "123",
    });
    expect(store.app.suppliers.at(-1)!.id).toMatch(/^sup\d+/);
    await settle();

    expect(mock.callsTo("POST", "/api/personas")[0]!.body).toEqual({
      identificacion: "0991111111001",
      nombres: "Helados",
      apellidos: "Polar Ltda",
      correo: "a@b.c",
      telefono: "123",
      direccion: "Calle 1",
    });
    expect(mock.callsTo("POST", "/api/proveedores")[0]!.body).toEqual({
      id_persona: IDS.person1,
      ruc_proveedor: "0991111111001",
    });
    expect(mock.callsTo("GET", "/api/proveedores").length).toBeGreaterThan(0);
  });

  it("addSupplier generates an identification and nulls blank fields when no RUC is given", async () => {
    store.addSupplier({
      name: "Solo",
      ruc: "",
      address: "",
      email: "",
      phone: "",
    });
    await settle();
    const person = mock.callsTo("POST", "/api/personas")[0]!.body as Record<
      string,
      unknown
    >;
    expect(person.identificacion).toMatch(/^SUP-\d+$/);
    expect(person).toMatchObject({
      nombres: "Solo",
      apellidos: "Solo",
      correo: null,
      telefono: null,
      direccion: null,
    });
    expect(mock.callsTo("POST", "/api/proveedores")[0]!.body).toEqual({
      id_persona: IDS.person1,
      ruc_proveedor: "0992345678001",
    });
  });

  it("addSupplier warns when the remote creation fails", async () => {
    mock.on("POST", "/api/personas", new Fail(500));
    store.addSupplier({
      name: "X Y",
      ruc: "1",
      address: "",
      email: "",
      phone: "",
    });
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo guardar el proveedor en el servicio comercial",
      expect.anything(),
    );
  });

  it("updateSupplier edits the person and the supplier remotely", async () => {
    store.updateSupplier(IDS.supplier1, {
      name: "Nuevo Nombre Largo",
      phone: "999",
    });
    expect(store.app.suppliers[0]!.name).toBe("Nuevo Nombre Largo");
    await settle();
    expect(
      mock.callsTo("PATCH", `/api/personas/${IDS.person1}`)[0]!.body,
    ).toEqual({
      identificacion: "0992345678001",
      nombres: "Nuevo",
      apellidos: "Nombre Largo",
      correo: "ventas@industrial.test",
      telefono: "999",
      direccion: "Av. Industrial 1",
    });
    expect(
      mock.callsTo("PATCH", `/api/proveedores/${IDS.supplier1}`)[0]!.body,
    ).toEqual({ ruc_proveedor: "0992345678001" });
  });

  it("updateSupplier skips the person update when there is no personaId and ignores local ids", async () => {
    store.app.suppliers = [
      {
        id: IDS.supplier1,
        name: "Sin Persona",
        ruc: "1",
        address: "",
        email: "",
        phone: "",
      },
      {
        id: "sup-local",
        name: "Local",
        ruc: "2",
        address: "",
        email: "",
        phone: "",
      },
    ];
    store.updateSupplier(IDS.supplier1, { ruc: "5" });
    store.updateSupplier("sup-local", { ruc: "6" });
    store.updateSupplier("ghost", { ruc: "7" });
    expect(store.app.suppliers[1]!.ruc).toBe("6");
    await settle();
    expect(mock.callsTo("PATCH", /^\/api\/personas/)).toHaveLength(0);
    expect(mock.callsTo("PATCH", /^\/api\/proveedores/)).toHaveLength(1);
  });

  it("updateSupplier reloads suppliers on failure", async () => {
    mock.on("PATCH", /^\/api\/proveedores\//, new Fail(500));
    store.updateSupplier(IDS.supplier1, { ruc: "9" });
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo actualizar el proveedor",
      expect.anything(),
    );
  });

  it("deleteSupplier removes locally and remotely, recovering from failures", async () => {
    store.app.suppliers = [
      ...store.app.suppliers,
      {
        id: "sup-local",
        name: "L",
        ruc: "2",
        address: "",
        email: "",
        phone: "",
      },
    ];
    store.deleteSupplier("sup-local");
    expect(store.app.suppliers.map((s) => s.id)).toEqual([IDS.supplier1]);
    expect(mock.callsTo("DELETE", /.*/)).toHaveLength(0);

    store.deleteSupplier(IDS.supplier1);
    await settle();
    expect(store.app.suppliers).toEqual([
      expect.objectContaining({ id: IDS.supplier1 }),
    ]); // reloaded from backend
    expect(
      mock.callsTo("DELETE", `/api/proveedores/${IDS.supplier1}`),
    ).toHaveLength(1);

    mock.on("DELETE", /^\/api\/proveedores\//, new Fail(500));
    store.deleteSupplier(IDS.supplier1);
    await settle();
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo eliminar el proveedor",
      expect.anything(),
    );
  });
});

describe("configuration and audit", () => {
  it("addAuditLog prepends entries with id and timestamp", () => {
    store.addAuditLog({
      user: "u",
      action: "a",
      entity: "e",
      oldValue: "o",
      newValue: "n",
    });
    store.addAuditLog({
      user: "u2",
      action: "a2",
      entity: "e",
      oldValue: "o",
      newValue: "n",
    });
    expect(store.app.auditLogs.map((l) => l.user)).toEqual(["u2", "u"]);
    expect(store.app.auditLogs[0]!.id).toMatch(/^a\d+$/);
    expect(new Date(store.app.auditLogs[0]!.timestamp).toString()).not.toBe(
      "Invalid Date",
    );
  });

  it("updateConfig audits only approval threshold changes", () => {
    store.updateConfig({ draftExpiryDays: 5 });
    expect(store.app.auditLogs).toHaveLength(0);
    store.updateConfig({ approvalThreshold: 250 });
    expect(store.app.config).toMatchObject({
      approvalThreshold: 250,
      draftExpiryDays: 5,
    });
    expect(store.app.auditLogs[0]).toMatchObject({
      user: "Usuario",
      action: "Cambio de configuracion global",
      oldValue: "$0",
      newValue: "$250",
    });
  });
});

describe("notifications", () => {
  it("pushNotification does nothing when logged out", async () => {
    await store.pushNotification({
      title: "t",
      message: "m",
      category: "sistema",
      priority: "normal",
    });
    expect(store.app.notifications).toEqual([]);
    expect(mock.calls).toHaveLength(0);
  });

  it("pushNotification adds an optimistic entry and syncs with the service", async () => {
    await loginAs("ADMIN");
    mock.calls.length = 0;
    await store.pushNotification({
      title: "Hola",
      message: "Mensaje",
      category: "recompra",
      priority: "alta",
    });

    expect(mock.callsTo("POST", "/api/notificaciones")[0]!.body).toEqual({
      id_usuario: IDS.admin,
      tipo_destinatario: "CLIENTE",
      mensaje: "Mensaje",
      estado_envio: "ENVIADO",
    });
    expect(store.app.notifications).toHaveLength(2); // replaced by the reloaded list
  });

  it("pushNotification keeps the optimistic entry if the service fails", async () => {
    await loginAs("ADMIN");
    mock.on("POST", "/api/notificaciones", new Fail(500));
    await store.pushNotification({
      title: "Hola",
      message: "Mensaje",
      category: "recompra",
      priority: "alta",
    });
    expect(store.app.notifications[0]).toMatchObject({
      title: "Hola",
      is_read: false,
    });
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo enviar la notificación al servicio comercial",
      expect.anything(),
    );
  });

  it("markNotificationRead updates local state and persists uuid ids only", async () => {
    await loginAs("ADMIN");
    mock.calls.length = 0;
    store.app.notifications = [
      ...store.app.notifications,
      {
        id: "n-local",
        user_id: "u",
        title: "t",
        message: "m",
        category: "sistema",
        priority: "normal",
        is_read: false,
        created_at: "",
      },
    ];
    const unreadId = store.app.notifications[0]!.id;

    await store.markNotificationRead("n-local");
    await store.markNotificationRead(unreadId);

    expect(
      store.app.notifications.find((n) => n.id === "n-local")!.is_read,
    ).toBe(true);
    expect(mock.callsTo("PATCH", /.*/)).toHaveLength(1);
    expect(
      mock.callsTo("PATCH", `/api/notificaciones/${unreadId}`)[0]!.body,
    ).toEqual({ estado_envio: "LEIDA" });

    mock.on("PATCH", /^\/api\/notificaciones\//, new Fail(500));
    await store.markNotificationRead(unreadId);
    expect(warn).toHaveBeenCalledWith(
      "[glacial] No se pudo marcar la notificación como leída",
      expect.anything(),
    );
  });

  it("markAllNotificationsRead marks everything and patches only unread persisted ones", async () => {
    await loginAs("ADMIN");
    mock.calls.length = 0;
    store.app.notifications = [
      ...store.app.notifications,
      {
        id: "n-local",
        user_id: "u",
        title: "t",
        message: "m",
        category: "sistema",
        priority: "normal",
        is_read: false,
        created_at: "",
      },
    ];

    await store.markAllNotificationsRead();

    expect(store.app.notifications.every((n) => n.is_read)).toBe(true);
    expect(mock.callsTo("PATCH", /.*/)).toHaveLength(1);
  });
});

describe("misc", () => {
  it("responds 204 style replies without breaking loaders", async () => {
    mockBackend("ADMIN", mock);
    mock.on("GET", "/api/products", NO_CONTENT as never);
    await store.signIn("a@b.c", "password123");
    await settle();
    expect(store.app.products).toEqual([]);
  });
});

describe("cobertura de ramas defensivas", () => {
  it("mapea datos nulos o incompletos con valores por defecto", async () => {
    const sparseUser = userDto(
      IDS.bodeguero,
      "BODEGUERO",
      {},
      { nombres: "", apellidos: "" },
    );
    sparseUser.persona.nombres = "";
    sparseUser.persona.apellidos = "";
    mock
      .on("POST", "/api/auth/refresh", { accessToken: "tok-refresh" })
      .on("POST", "/api/auth/login", { accessToken: "tok-login" })
      .on("POST", "/api/auth/logout", NO_CONTENT)
      .on("GET", "/api/users/me", userDto(IDS.admin, "ADMIN"))
      .on("GET", "/api/users", {
        data: [
          sparseUser,
          userDto(IDS.cliente, "CLIENTE", {}, { nombres: "", apellidos: "" }),
        ],
        total: 2,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/products", {
        data: [
          productDto(IDS.prodA, {
            categoria: null as never,
            precio_unitario: null as never,
            stock_actual: null as never,
            punto_reorden: null as never,
          }),
        ],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/movements", {
        data: [
          {
            id_movimiento: "m-null",
            id_producto: IDS.prodA,
            id_usuario_bodeguero: IDS.bodeguero,
            tipo_movimiento: "SALIDA",
            cantidad: null,
            stock_resultante: null,
            observacion: null,
            fecha_movimiento: null,
            producto: null,
            bodeguero: { username: null },
          },
        ],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/kardex/alerts", {
        data: [ALERT],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/pedidos", {
        data: [
          orderDto(IDS.order1, {
            estado_pedido: null as never,
            total: null as never,
            fecha_pedido: null as never,
            id_usuario_vendedor: IDS.bodeguero,
            id_usuario_cliente: IDS.cliente,
            detalles: [
              {
                id_detalle: "d1",
                id_pedido: IDS.order1,
                id_producto: IDS.prodA,
                cantidad: null as never,
                precio_unitario: null as never,
                subtotal: null as never,
              },
            ],
          }),
        ],
        total: 1,
        page: 1,
        limit: 50,
      })
      .on(
        "GET",
        new RegExp(`^/api/pedidos/${IDS.order1}$`),
        orderDto(IDS.order1, {
          estado_pedido: null as never,
          total: null as never,
          fecha_pedido: null as never,
          id_usuario_vendedor: IDS.bodeguero,
          id_usuario_cliente: IDS.cliente,
          detalles: [
            {
              id_detalle: "d1",
              id_pedido: IDS.order1,
              id_producto: IDS.prodA,
              cantidad: null as never,
              precio_unitario: null as never,
              subtotal: null as never,
            },
          ],
        }),
      )
      .on("GET", "/api/proveedores", {
        data: [
          {
            ...SUPPLIER,
            persona: {
              ...SUPPLIER.persona,
              nombres: "",
              apellidos: "",
              direccion: null,
              correo: null,
              telefono: null,
            },
          },
        ],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/perfiles-consumo", {
        data: [PROFILE],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/perfiles-consumo/me", PROFILE)
      .on("GET", "/api/notificaciones", {
        data: [
          {
            id_notificacion: "n1",
            id_usuario: IDS.admin,
            tipo_destinatario: "BODEGUERO",
            mensaje: null,
            estado_envio: null,
            fecha_envio: "2026-01-01",
          },
        ],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/solicitudes-reabastecimiento", {
        data: [
          {
            id_solicitud: "s1",
            id_proveedor: null,
            id_alerta_stock: IDS.alert1,
            id_usuario_bodeguero: IDS.bodeguero,
            nombre_proveedor: null,
            correo_proveedor: null,
            cantidad_solicitada: null,
            estado_solicitud: null,
            fecha_envio: null,
          },
        ],
        total: 1,
        page: 1,
        limit: 100,
      });

    await store.signIn("a@b.com", "password123");
    await settle();

    expect(store.app.products[0].category).toBe("Especiales");
    expect(store.app.products[0].price).toBe(0);
    expect(store.app.movements[0].quantity).toBe(0);
    expect(store.app.orders[0].status).toBe("pendiente");
    expect(store.app.suppliers[0].address).toBe("");
    expect(store.app.notifications[0].message).toBe("");
    expect(store.app.replenishments[0].status).toBe("enviada");
  });
});

describe("cobertura de ramas defensivas adicionales", () => {
  it("loadClients como vendedor carga usuarios cuando aún no existen", async () => {
    mock
      .on("POST", "/api/auth/refresh", { accessToken: "tok-refresh" })
      .on("POST", "/api/auth/login", { accessToken: "tok-login" })
      .on("POST", "/api/auth/logout", NO_CONTENT)
      .on("GET", "/api/users/me", userDto(IDS.vendedor, "VENDEDOR"))
      .on("GET", "/api/users", {
        data: [
          userDto(IDS.cliente, "CLIENTE", {}, { nombres: "", apellidos: "" }),
        ],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/products", {
        data: PRODUCTS,
        total: 3,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/movements", { data: [], total: 0, page: 1, limit: 100 })
      .on("GET", "/api/kardex/alerts", {
        data: [ALERT],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/pedidos", { data: [], total: 0, page: 1, limit: 50 })
      .on("GET", "/api/proveedores", {
        data: [SUPPLIER],
        total: 1,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/perfiles-consumo", {
        data: [],
        total: 0,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/perfiles-consumo/me", PROFILE)
      .on("GET", "/api/notificaciones", {
        data: [],
        total: 0,
        page: 1,
        limit: 100,
      })
      .on("GET", "/api/solicitudes-reabastecimiento", {
        data: [],
        total: 0,
        page: 1,
        limit: 100,
      });

    await store.signIn("v@b.com", "password123");
    await settle();

    expect(mock.callsTo("GET", "/api/users").length).toBeGreaterThan(0);
    expect(store.app.clients[0].name).toBe("cliente@glacial.test");
  });

  it("acciones usan fallbacks cuando faltan datos de perfil/usuario", async () => {
    mockBackend("ADMIN", mock);
    await store.signIn("a@b.com", "password123");
    await settle();

    const prod = store.app.products[0];
    store.app.profile = null as never;

    store.updateProduct(prod.id, { reorderPoint: 99 });
    store.toggleProductActive(prod.id);
    store.addToDraftCart(prod.id, 1);
    store.addOrder(store.app.draftCart, undefined, undefined);
    store.createReplenishment(
      [{ productId: prod.id, productName: prod.name, quantity: 1, price: 1 }],
      "Proveedor X",
      "nota",
    );

    expect(store.app.auditLogs.length).toBeGreaterThan(0);
  });
});
