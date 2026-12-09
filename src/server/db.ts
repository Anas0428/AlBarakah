import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Pool, PoolClient } from "pg";
import { createInitialMockData } from "@/data/mockData";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import {
  AdminRole,
  AdminUser,
  Category,
  Customer,
  InventoryMovement,
  Order,
  OrderItem,
  OrderStatus,
  OrderStatusHistoryEntry,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductColor,
  ProductImage,
  ProductStatus,
  Promotion,
  StoreBanner,
  StoreContent,
  StoreFaqItem,
} from "@/types/domain";

export interface PersistedAdminUser extends AdminUser {
  passwordHash: string;
}

/** Bump when the persisted shape changes; older snapshots are reseeded. */
export const DB_SCHEMA_VERSION = 2;

export interface PersistedDatabaseSnapshot {
  schemaVersion?: number;
  categories: Category[];
  products: Product[];
  customers: Customer[];
  orders: Order[];
  orderItems: OrderItem[];
  inventoryMovements: InventoryMovement[];
  adminUsers: PersistedAdminUser[];
  promotions: Promotion[];
  storeContent: StoreContent;
}

/** Hash a plaintext password using scrypt with a random 16-byte salt. */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

/** Verify a plaintext password against a stored `salt:hash` value. */
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function generateServerId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString("hex")}`;
}

function getDefaultSeedPassword(): string {
  return process.env.ADMIN_SEED_PASSWORD || "Albarakah@2026";
}

function buildInitialPersistedSnapshot(): PersistedDatabaseSnapshot {
  const base = createInitialMockData();
  const seedPassword = getDefaultSeedPassword();
  return {
    schemaVersion: DB_SCHEMA_VERSION,
    ...base,
    adminUsers: base.adminUsers.map((u) => ({
      ...u,
      passwordHash: hashPassword(seedPassword),
    })),
  };
}

function cloneSnapshot<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

const globalForStore = globalThis as unknown as {
  __albarakahPgPool?: Pool;
  __albarakahPgReady?: Promise<void>;
  __albarakahMemSnapshot?: PersistedDatabaseSnapshot;
  __albarakahMutex?: Promise<void>;
};

export function getDatabaseMode(): "postgres" | "json-store" {
  return process.env.DATABASE_URL ? "postgres" : "json-store";
}

function getPgPool(): Pool {
  if (globalForStore.__albarakahPgPool) {
    return globalForStore.__albarakahPgPool;
  }
  const connectionString = process.env.DATABASE_URL!;
  const isLocalPg =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  const pool = new Pool({
    connectionString,
    ssl:
      process.env.DATABASE_SSL === "false" || isLocalPg
        ? false
        : { rejectUnauthorized: false },
  });
  globalForStore.__albarakahPgPool = pool;
  return pool;
}

async function ensurePgSchemaAndSeed(pool: Pool): Promise<void> {
  if (!globalForStore.__albarakahPgReady) {
    globalForStore.__albarakahPgReady = (async () => {
      const client = await pool.connect();
      try {
        // Legacy schema (variant/size model) is incompatible — drop all tables
        // so the store reseeds cleanly under the meter-based schema.
        const regRes = await client.query<{ t: string | null }>(
          "SELECT to_regclass('public.products') AS t"
        );
        if (regRes.rows[0]?.t) {
          const colRes = await client.query<{ c: string }>(
            `SELECT COUNT(*)::text AS c FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'products'
               AND column_name = 'stock_meters'`
          );
          if (Number(colRes.rows[0]?.c ?? 0) === 0) {
            await client.query(`
              DROP TABLE IF EXISTS order_status_history,
                order_items, orders, inventory_movements, product_variants,
                products, categories, customers, admin_users,
                promotions, store_content CASCADE;
            `);
          }
        }

        await client.query(`
          CREATE TABLE IF NOT EXISTS categories (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            slug TEXT NOT NULL UNIQUE,
            description TEXT NOT NULL DEFAULT '',
            display_order INTEGER NOT NULL DEFAULT 1,
            kind TEXT NOT NULL CHECK(kind IN ('category', 'collection')),
            seasons_json TEXT NOT NULL DEFAULT '[]'
          );

          CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            sku TEXT NOT NULL UNIQUE,
            description TEXT NOT NULL DEFAULT '',
            category_id TEXT NOT NULL REFERENCES categories(id),
            collection_ids_json TEXT NOT NULL DEFAULT '[]',
            base_price DOUBLE PRECISION NOT NULL,
            sale_price DOUBLE PRECISION,
            status TEXT NOT NULL CHECK(status IN ('draft', 'published', 'archived')),
            visibility TEXT NOT NULL CHECK(visibility IN ('visible', 'hidden')),
            is_featured BOOLEAN NOT NULL DEFAULT FALSE,
            images_json TEXT NOT NULL DEFAULT '[]',
            colors_json TEXT NOT NULL DEFAULT '[]',
            waistcoat_enabled BOOLEAN NOT NULL DEFAULT FALSE,
            stock_meters DOUBLE PRECISION NOT NULL DEFAULT 0,
            stock_total_meters DOUBLE PRECISION NOT NULL DEFAULT 0,
            low_stock_threshold_percent DOUBLE PRECISION NOT NULL DEFAULT 10,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );

          CREATE TABLE IF NOT EXISTS customers (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            email TEXT,
            delivery_address TEXT NOT NULL,
            city TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
          );

          CREATE TABLE IF NOT EXISTS admin_users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('SUPER_ADMIN', 'MANAGER')),
            status TEXT NOT NULL CHECK(status IN ('active', 'suspended')),
            last_active_at TEXT NOT NULL
          );

          CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            order_number TEXT NOT NULL UNIQUE,
            customer_id TEXT NOT NULL REFERENCES customers(id),
            status TEXT NOT NULL CHECK(status IN ('New', 'Pending Confirmation', 'Confirmed', 'Processing', 'Dispatched', 'Delivered', 'Cancelled', 'Returned')),
            subtotal DOUBLE PRECISION NOT NULL,
            discount_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
            delivery_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
            total_amount DOUBLE PRECISION NOT NULL,
            payment_method TEXT NOT NULL,
            payment_status TEXT NOT NULL,
            tracking_reference TEXT,
            promotion_code TEXT,
            assigned_staff_id TEXT REFERENCES admin_users(id),
            internal_notes TEXT NOT NULL DEFAULT '',
            cancellation_or_return_reason TEXT,
            whatsapp_handoff_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );

          CREATE TABLE IF NOT EXISTS order_items (
            id TEXT PRIMARY KEY,
            order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
            product_id TEXT NOT NULL REFERENCES products(id),
            product_name TEXT NOT NULL,
            item_label TEXT NOT NULL,
            sku TEXT NOT NULL,
            color_name TEXT,
            color_hex TEXT,
            purchase_option TEXT NOT NULL DEFAULT 'suit',
            quantity INTEGER NOT NULL,
            meters DOUBLE PRECISION NOT NULL DEFAULT 0,
            unit_price DOUBLE PRECISION NOT NULL
          );

          CREATE TABLE IF NOT EXISTS order_status_history (
            id TEXT PRIMARY KEY,
            order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
            from_status TEXT,
            to_status TEXT NOT NULL,
            actor_id TEXT NOT NULL,
            actor_name TEXT NOT NULL,
            note TEXT,
            timestamp TEXT NOT NULL
          );

          CREATE TABLE IF NOT EXISTS inventory_movements (
            id TEXT PRIMARY KEY,
            product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            quantity_change DOUBLE PRECISION NOT NULL,
            reason TEXT NOT NULL,
            actor_id TEXT NOT NULL,
            actor_name TEXT NOT NULL,
            note TEXT,
            timestamp TEXT NOT NULL
          );

          CREATE TABLE IF NOT EXISTS promotions (
            id TEXT PRIMARY KEY,
            code TEXT NOT NULL UNIQUE,
            description TEXT NOT NULL DEFAULT '',
            discount_type TEXT NOT NULL CHECK(discount_type IN ('percentage', 'fixed')),
            discount_value DOUBLE PRECISION NOT NULL,
            min_order_amount DOUBLE PRECISION,
            valid_from TEXT NOT NULL,
            valid_to TEXT NOT NULL,
            usage_limit INTEGER NOT NULL,
            usage_count INTEGER NOT NULL DEFAULT 0,
            is_active BOOLEAN NOT NULL DEFAULT TRUE
          );

          CREATE TABLE IF NOT EXISTS store_content (
            id TEXT PRIMARY KEY,
            banners_json TEXT NOT NULL,
            shipping_info TEXT NOT NULL,
            return_policy TEXT NOT NULL,
            contact_phone TEXT NOT NULL,
            whatsapp_order_number TEXT NOT NULL,
            contact_email TEXT NOT NULL,
            store_address TEXT NOT NULL,
            faqs_json TEXT NOT NULL
          );
        `);

        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(748291)");
        const res = await client.query<{ c: string }>(
          "SELECT COUNT(*)::text as c FROM admin_users"
        );
        if (Number(res.rows[0]?.c ?? 0) === 0) {
          await writeSnapshotToPgClient(client, buildInitialPersistedSnapshot());
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        globalForStore.__albarakahPgReady = undefined;
        throw err;
      } finally {
        client.release();
      }
    })();
  }
  await globalForStore.__albarakahPgReady;
}

async function readSnapshotFromPgClient(
  client: PoolClient
): Promise<PersistedDatabaseSnapshot> {
  const [
    catRes,
    prodRes,
    custRes,
    adminRes,
    orderRes,
    itemRes,
    histRes,
    movRes,
    promoRes,
    contentRes,
  ] = await Promise.all([
    client.query("SELECT * FROM categories ORDER BY display_order ASC"),
    client.query("SELECT * FROM products ORDER BY updated_at DESC"),
    client.query("SELECT * FROM customers"),
    client.query("SELECT * FROM admin_users"),
    client.query("SELECT * FROM orders ORDER BY created_at DESC"),
    client.query("SELECT * FROM order_items"),
    client.query("SELECT * FROM order_status_history ORDER BY timestamp ASC"),
    client.query("SELECT * FROM inventory_movements ORDER BY timestamp DESC"),
    client.query("SELECT * FROM promotions ORDER BY valid_to DESC"),
    client.query("SELECT * FROM store_content WHERE id = 'default'"),
  ]);

  const historyByOrder = new Map<string, OrderStatusHistoryEntry[]>();
  for (const hr of histRes.rows) {
    const orderId = String(hr.order_id);
    const list = historyByOrder.get(orderId) ?? [];
    list.push({
      id: String(hr.id),
      fromStatus: hr.from_status ? (String(hr.from_status) as OrderStatus) : null,
      toStatus: String(hr.to_status) as OrderStatus,
      actorId: String(hr.actor_id),
      actorName: String(hr.actor_name),
      note: hr.note ? String(hr.note) : undefined,
      timestamp: String(hr.timestamp),
    });
    historyByOrder.set(orderId, list);
  }

  const scRow = contentRes.rows[0];
  const storeContent: StoreContent = scRow
    ? {
        banners: JSON.parse(String(scRow.banners_json ?? "[]")) as StoreBanner[],
        shippingInfo: String(scRow.shipping_info ?? ""),
        returnPolicy: String(scRow.return_policy ?? ""),
        contactPhone: String(scRow.contact_phone ?? ""),
        whatsappOrderNumber: String(scRow.whatsapp_order_number ?? ""),
        contactEmail: String(scRow.contact_email ?? ""),
        storeAddress: String(scRow.store_address ?? ""),
        faqs: JSON.parse(String(scRow.faqs_json ?? "[]")) as StoreFaqItem[],
      }
    : createInitialMockData().storeContent;

  return {
    categories: catRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      slug: String(r.slug),
      description: String(r.description ?? ""),
      displayOrder: Number(r.display_order),
      kind: r.kind as Category["kind"],
      seasons: JSON.parse(String(r.seasons_json ?? "[]")) as string[],
    })),
    products: prodRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      sku: String(r.sku),
      description: String(r.description ?? ""),
      categoryId: String(r.category_id),
      collectionIds: JSON.parse(String(r.collection_ids_json ?? "[]")) as string[],
      basePrice: Number(r.base_price),
      salePrice:
        r.sale_price !== null && r.sale_price !== undefined
          ? Number(r.sale_price)
          : undefined,
      status: r.status as ProductStatus,
      visibility: r.visibility as "visible" | "hidden",
      isFeatured: Boolean(r.is_featured),
      images: JSON.parse(String(r.images_json ?? "[]")) as ProductImage[],
      colors: JSON.parse(String(r.colors_json ?? "[]")) as ProductColor[],
      waistcoatEnabled: Boolean(r.waistcoat_enabled),
      stockMeters: Number(r.stock_meters ?? 0),
      stockTotalMeters: Number(r.stock_total_meters ?? 0),
      lowStockThresholdPercent: Number(r.low_stock_threshold_percent ?? 10),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    })),
    customers: custRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      phone: String(r.phone),
      email: r.email ? String(r.email) : undefined,
      deliveryAddress: String(r.delivery_address),
      city: String(r.city),
      notes: String(r.notes ?? ""),
      createdAt: String(r.created_at),
    })),
    adminUsers: adminRes.rows.map((r) => {
      const role = r.role as AdminRole;
      return {
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        passwordHash: String(r.password_hash),
        role,
        permissions: ROLE_DEFINITIONS[role].permissions,
        status: r.status as AdminUser["status"],
        lastActiveAt: String(r.last_active_at),
      };
    }),
    orders: orderRes.rows.map((r) => ({
      id: String(r.id),
      orderNumber: String(r.order_number),
      customerId: String(r.customer_id),
      status: r.status as OrderStatus,
      subtotal: Number(r.subtotal),
      discountAmount: Number(r.discount_amount),
      deliveryFee: Number(r.delivery_fee),
      totalAmount: Number(r.total_amount),
      paymentMethod: r.payment_method as PaymentMethod,
      paymentStatus: r.payment_status as PaymentStatus,
      trackingReference: r.tracking_reference
        ? String(r.tracking_reference)
        : undefined,
      promotionCode: r.promotion_code ? String(r.promotion_code) : undefined,
      assignedStaffId: r.assigned_staff_id
        ? String(r.assigned_staff_id)
        : undefined,
      internalNotes: String(r.internal_notes ?? ""),
      cancellationOrReturnReason: r.cancellation_or_return_reason
        ? String(r.cancellation_or_return_reason)
        : undefined,
      whatsappHandoffAt: r.whatsapp_handoff_at
        ? String(r.whatsapp_handoff_at)
        : undefined,
      statusHistory: historyByOrder.get(String(r.id)) ?? [],
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    })),
    orderItems: itemRes.rows.map((r) => ({
      id: String(r.id),
      orderId: String(r.order_id),
      productId: String(r.product_id),
      productName: String(r.product_name),
      itemLabel: String(r.item_label),
      sku: String(r.sku),
      colorName: r.color_name ? String(r.color_name) : undefined,
      colorHex: r.color_hex ? String(r.color_hex) : undefined,
      purchaseOption: (r.purchase_option === "suit_waistcoat"
        ? "suit_waistcoat"
        : "suit") as OrderItem["purchaseOption"],
      quantity: Number(r.quantity),
      meters: Number(r.meters ?? 0),
      unitPrice: Number(r.unit_price),
    })),
    inventoryMovements: movRes.rows.map((r) => ({
      id: String(r.id),
      productId: String(r.product_id),
      quantityChange: Number(r.quantity_change),
      reason: r.reason as InventoryMovement["reason"],
      actorId: String(r.actor_id),
      actorName: String(r.actor_name),
      note: r.note ? String(r.note) : undefined,
      timestamp: String(r.timestamp),
    })),
    promotions: promoRes.rows.map((r) => ({
      id: String(r.id),
      code: String(r.code),
      description: String(r.description ?? ""),
      discountType: r.discount_type as Promotion["discountType"],
      discountValue: Number(r.discount_value),
      minOrderAmount:
        r.min_order_amount !== null && r.min_order_amount !== undefined
          ? Number(r.min_order_amount)
          : undefined,
      validFrom: String(r.valid_from),
      validTo: String(r.valid_to),
      usageLimit: Number(r.usage_limit),
      usageCount: Number(r.usage_count),
      isActive: Boolean(r.is_active),
    })),
    storeContent,
  };
}

async function writeSnapshotToPgClient(
  client: PoolClient,
  snapshot: PersistedDatabaseSnapshot
): Promise<void> {
  await client.query(`
    DELETE FROM order_status_history;
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM inventory_movements;
    DELETE FROM products;
    DELETE FROM categories;
    DELETE FROM customers;
    DELETE FROM admin_users;
    DELETE FROM promotions;
    DELETE FROM store_content;
  `);

  for (const c of snapshot.categories) {
    await client.query(
      `INSERT INTO categories (id, name, slug, description, display_order, kind, seasons_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [c.id, c.name, c.slug, c.description, c.displayOrder, c.kind, JSON.stringify(c.seasons ?? [])]
    );
  }

  for (const p of snapshot.products) {
    await client.query(
      `INSERT INTO products (id, name, sku, description, category_id, collection_ids_json, base_price, sale_price, status, visibility, is_featured, images_json, colors_json, waistcoat_enabled, stock_meters, stock_total_meters, low_stock_threshold_percent, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
      [
        p.id,
        p.name,
        p.sku,
        p.description,
        p.categoryId,
        JSON.stringify(p.collectionIds),
        p.basePrice,
        p.salePrice ?? null,
        p.status,
        p.visibility,
        p.isFeatured,
        JSON.stringify(p.images),
        JSON.stringify(p.colors ?? []),
        p.waistcoatEnabled ?? false,
        p.stockMeters ?? 0,
        p.stockTotalMeters ?? 0,
        p.lowStockThresholdPercent ?? 10,
        p.createdAt,
        p.updatedAt,
      ]
    );
  }

  for (const cu of snapshot.customers) {
    await client.query(
      `INSERT INTO customers (id, name, phone, email, delivery_address, city, notes, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        cu.id,
        cu.name,
        cu.phone,
        cu.email ?? null,
        cu.deliveryAddress,
        cu.city,
        cu.notes,
        cu.createdAt,
      ]
    );
  }

  for (const au of snapshot.adminUsers) {
    await client.query(
      `INSERT INTO admin_users (id, name, email, password_hash, role, status, last_active_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [au.id, au.name, au.email, au.passwordHash, au.role, au.status, au.lastActiveAt]
    );
  }

  for (const o of snapshot.orders) {
    await client.query(
      `INSERT INTO orders (id, order_number, customer_id, status, subtotal, discount_amount, delivery_fee, total_amount, payment_method, payment_status, tracking_reference, promotion_code, assigned_staff_id, internal_notes, cancellation_or_return_reason, whatsapp_handoff_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
      [
        o.id,
        o.orderNumber,
        o.customerId,
        o.status,
        o.subtotal,
        o.discountAmount,
        o.deliveryFee,
        o.totalAmount,
        o.paymentMethod,
        o.paymentStatus,
        o.trackingReference ?? null,
        o.promotionCode ?? null,
        o.assignedStaffId ?? null,
        o.internalNotes,
        o.cancellationOrReturnReason ?? null,
        o.whatsappHandoffAt ?? null,
        o.createdAt,
        o.updatedAt,
      ]
    );

    for (const h of o.statusHistory) {
      await client.query(
        `INSERT INTO order_status_history (id, order_id, from_status, to_status, actor_id, actor_name, note, timestamp)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          h.id,
          o.id,
          h.fromStatus ?? null,
          h.toStatus,
          h.actorId,
          h.actorName,
          h.note ?? null,
          h.timestamp,
        ]
      );
    }
  }

  for (const oi of snapshot.orderItems) {
    await client.query(
      `INSERT INTO order_items (id, order_id, product_id, product_name, item_label, sku, color_name, color_hex, purchase_option, quantity, meters, unit_price)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        oi.id,
        oi.orderId,
        oi.productId,
        oi.productName,
        oi.itemLabel,
        oi.sku,
        oi.colorName ?? null,
        oi.colorHex ?? null,
        oi.purchaseOption ?? "suit",
        oi.quantity,
        oi.meters ?? 0,
        oi.unitPrice,
      ]
    );
  }

  for (const m of snapshot.inventoryMovements) {
    await client.query(
      `INSERT INTO inventory_movements (id, product_id, quantity_change, reason, actor_id, actor_name, note, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [m.id, m.productId, m.quantityChange, m.reason, m.actorId, m.actorName, m.note ?? null, m.timestamp]
    );
  }

  for (const pr of snapshot.promotions) {
    await client.query(
      `INSERT INTO promotions (id, code, description, discount_type, discount_value, min_order_amount, valid_from, valid_to, usage_limit, usage_count, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        pr.id,
        pr.code,
        pr.description,
        pr.discountType,
        pr.discountValue,
        pr.minOrderAmount ?? null,
        pr.validFrom,
        pr.validTo,
        pr.usageLimit,
        pr.usageCount,
        pr.isActive,
      ]
    );
  }

  const sc = snapshot.storeContent;
  await client.query(
    `INSERT INTO store_content (id, banners_json, shipping_info, return_policy, contact_phone, whatsapp_order_number, contact_email, store_address, faqs_json)
     VALUES ('default', $1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      JSON.stringify(sc.banners),
      sc.shippingInfo,
      sc.returnPolicy,
      sc.contactPhone,
      sc.whatsappOrderNumber,
      sc.contactEmail,
      sc.storeAddress,
      JSON.stringify(sc.faqs),
    ]
  );
}

function resolveJsonFilePath(): string {
  if (process.env.VERCEL === "1" || process.env.VERCEL_ENV) {
    return "/tmp/albarakah-db.json";
  }
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "albarakah.json");
}

function readJsonStore(): PersistedDatabaseSnapshot {
  if (globalForStore.__albarakahMemSnapshot) {
    return cloneSnapshot(globalForStore.__albarakahMemSnapshot);
  }

  const filePath = resolveJsonFilePath();
  try {
    if (fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
      const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, "utf8");
      const parsed = JSON.parse(raw) as PersistedDatabaseSnapshot;
      if (
        parsed &&
        parsed.schemaVersion === DB_SCHEMA_VERSION &&
        Array.isArray(parsed.adminUsers) &&
        parsed.adminUsers.length > 0
      ) {
        globalForStore.__albarakahMemSnapshot = parsed;
        return cloneSnapshot(parsed);
      }
    }
  } catch {
    // Fall back to seeding memory snapshot
  }

  const fresh = buildInitialPersistedSnapshot();
  globalForStore.__albarakahMemSnapshot = fresh;
  try {
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(filePath), { recursive: true });
    fs.writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(fresh, null, 2), "utf8");
  } catch {
    // Ignore read-only filesystem errors; memory cache remains active
  }
  return cloneSnapshot(fresh);
}

function writeJsonStore(snapshot: PersistedDatabaseSnapshot): void {
  globalForStore.__albarakahMemSnapshot = cloneSnapshot(snapshot);
  const filePath = resolveJsonFilePath();
  try {
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(filePath), { recursive: true });
    fs.writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(snapshot, null, 2), "utf8");
  } catch {
    // Ignore read-only filesystem errors on serverless environments
  }
}

async function withJsonMutex<T>(fn: () => Promise<T>): Promise<T> {
  const prev = globalForStore.__albarakahMutex ?? Promise.resolve();
  let release!: () => void;
  globalForStore.__albarakahMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

/**
 * Reads the current database snapshot from PostgreSQL (if DATABASE_URL is set)
 * or from the Vercel-safe JSON/in-memory store.
 */
export async function readDbSnapshot(): Promise<PersistedDatabaseSnapshot> {
  if (getDatabaseMode() === "postgres") {
    const pool = getPgPool();
    await ensurePgSchemaAndSeed(pool);
    const client = await pool.connect();
    try {
      return await readSnapshotFromPgClient(client);
    } finally {
      client.release();
    }
  }
  return readJsonStore();
}

/**
 * Atomically reads, mutates, and persists the database snapshot.
 */
export async function mutateDb<T>(
  mutator: (snapshot: PersistedDatabaseSnapshot) => T | Promise<T>
): Promise<T> {
  if (getDatabaseMode() === "postgres") {
    const pool = getPgPool();
    await ensurePgSchemaAndSeed(pool);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(748291)");
      const snapshot = await readSnapshotFromPgClient(client);
      const result = await mutator(snapshot);
      await writeSnapshotToPgClient(client, snapshot);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  return withJsonMutex(async () => {
    const snapshot = readJsonStore();
    const result = await mutator(snapshot);
    writeJsonStore(snapshot);
    return result;
  });
}

export async function resetDbSnapshot(): Promise<void> {
  const fresh = buildInitialPersistedSnapshot();
  if (getDatabaseMode() === "postgres") {
    const pool = getPgPool();
    await ensurePgSchemaAndSeed(pool);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(748291)");
      await writeSnapshotToPgClient(client, fresh);
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    return;
  }

  await withJsonMutex(async () => {
    writeJsonStore(fresh);
  });
}
