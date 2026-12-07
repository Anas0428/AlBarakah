import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Database from "better-sqlite3";
import { createInitialMockData } from "@/data/mockData";

const globalForDb = globalThis as unknown as {
  __albarakahDb?: Database.Database;
};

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

const DEMO_PASSWORD = "Albarakah@2026";

function createSchema(db: Database.Database): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 1,
      kind TEXT NOT NULL CHECK(kind IN ('category', 'collection'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sku TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      category_id TEXT NOT NULL REFERENCES categories(id),
      collection_ids_json TEXT NOT NULL DEFAULT '[]',
      base_price REAL NOT NULL,
      sale_price REAL,
      status TEXT NOT NULL CHECK(status IN ('draft', 'published', 'archived')),
      visibility TEXT NOT NULL CHECK(visibility IN ('visible', 'hidden')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      images_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sku TEXT NOT NULL UNIQUE,
      size TEXT NOT NULL,
      color TEXT NOT NULL,
      color_hex TEXT,
      price_override REAL,
      available_quantity INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 5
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
      role TEXT NOT NULL CHECK(role IN ('OWNER_SUPER_ADMIN', 'STORE_MANAGER', 'ORDER_STAFF', 'ANALYST_READ_ONLY')),
      status TEXT NOT NULL CHECK(status IN ('active', 'suspended')),
      last_active_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL REFERENCES customers(id),
      status TEXT NOT NULL CHECK(status IN ('New', 'Pending Confirmation', 'Confirmed', 'Processing', 'Dispatched', 'Delivered', 'Cancelled', 'Returned')),
      subtotal REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      delivery_fee REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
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
      variant_id TEXT NOT NULL REFERENCES product_variants(id),
      product_name TEXT NOT NULL,
      variant_label TEXT NOT NULL,
      sku TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL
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
      variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      quantity_change INTEGER NOT NULL,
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
      discount_value REAL NOT NULL,
      min_order_amount REAL,
      valid_from TEXT NOT NULL,
      valid_to TEXT NOT NULL,
      usage_limit INTEGER NOT NULL,
      usage_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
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
}

export function seedDatabase(db: Database.Database): void {
  const data = createInitialMockData();

  const tx = db.transaction(() => {
    db.exec(`
      DELETE FROM order_status_history;
      DELETE FROM order_items;
      DELETE FROM orders;
      DELETE FROM inventory_movements;
      DELETE FROM product_variants;
      DELETE FROM products;
      DELETE FROM categories;
      DELETE FROM customers;
      DELETE FROM admin_users;
      DELETE FROM promotions;
      DELETE FROM store_content;
    `);

    const insertCategory = db.prepare(
      `INSERT INTO categories (id, name, slug, description, display_order, kind)
       VALUES (@id, @name, @slug, @description, @displayOrder, @kind)`
    );
    for (const c of data.categories) insertCategory.run(c);

    const insertProduct = db.prepare(
      `INSERT INTO products (id, name, sku, description, category_id, collection_ids_json, base_price, sale_price, status, visibility, is_featured, images_json, created_at, updated_at)
       VALUES (@id, @name, @sku, @description, @categoryId, @collectionIdsJson, @basePrice, @salePrice, @status, @visibility, @isFeatured, @imagesJson, @createdAt, @updatedAt)`
    );
    for (const p of data.products) {
      insertProduct.run({
        id: p.id,
        name: p.name,
        sku: p.sku,
        description: p.description,
        categoryId: p.categoryId,
        collectionIdsJson: JSON.stringify(p.collectionIds),
        basePrice: p.basePrice,
        salePrice: p.salePrice ?? null,
        status: p.status,
        visibility: p.visibility,
        isFeatured: p.isFeatured ? 1 : 0,
        imagesJson: JSON.stringify(p.images),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      });
    }

    const insertVariant = db.prepare(
      `INSERT INTO product_variants (id, product_id, sku, size, color, color_hex, price_override, available_quantity, low_stock_threshold)
       VALUES (@id, @productId, @sku, @size, @color, @colorHex, @priceOverride, @availableQuantity, @lowStockThreshold)`
    );
    for (const v of data.variants) {
      insertVariant.run({
        id: v.id,
        productId: v.productId,
        sku: v.sku,
        size: v.size,
        color: v.color,
        colorHex: v.colorHex ?? null,
        priceOverride: v.priceOverride ?? null,
        availableQuantity: v.availableQuantity,
        lowStockThreshold: v.lowStockThreshold,
      });
    }

    const insertCustomer = db.prepare(
      `INSERT INTO customers (id, name, phone, email, delivery_address, city, notes, created_at)
       VALUES (@id, @name, @phone, @email, @deliveryAddress, @city, @notes, @createdAt)`
    );
    for (const c of data.customers) {
      insertCustomer.run({
        id: c.id,
        name: c.name,
        phone: c.phone,
        email: c.email ?? null,
        deliveryAddress: c.deliveryAddress,
        city: c.city,
        notes: c.notes,
        createdAt: c.createdAt,
      });
    }

    const insertAdmin = db.prepare(
      `INSERT INTO admin_users (id, name, email, password_hash, role, status, last_active_at)
       VALUES (@id, @name, @email, @passwordHash, @role, @status, @lastActiveAt)`
    );
    for (const u of data.adminUsers) {
      insertAdmin.run({
        id: u.id,
        name: u.name,
        email: u.email,
        passwordHash: hashPassword(DEMO_PASSWORD),
        role: u.role,
        status: u.status,
        lastActiveAt: u.lastActiveAt,
      });
    }

    const insertOrder = db.prepare(
      `INSERT INTO orders (id, order_number, customer_id, status, subtotal, discount_amount, delivery_fee, total_amount, payment_method, payment_status, tracking_reference, promotion_code, assigned_staff_id, internal_notes, cancellation_or_return_reason, whatsapp_handoff_at, created_at, updated_at)
       VALUES (@id, @orderNumber, @customerId, @status, @subtotal, @discountAmount, @deliveryFee, @totalAmount, @paymentMethod, @paymentStatus, @trackingReference, @promotionCode, @assignedStaffId, @internalNotes, @cancellationOrReturnReason, @whatsappHandoffAt, @createdAt, @updatedAt)`
    );
    const insertHistory = db.prepare(
      `INSERT INTO order_status_history (id, order_id, from_status, to_status, actor_id, actor_name, note, timestamp)
       VALUES (@id, @orderId, @fromStatus, @toStatus, @actorId, @actorName, @note, @timestamp)`
    );

    for (const o of data.orders) {
      insertOrder.run({
        id: o.id,
        orderNumber: o.orderNumber,
        customerId: o.customerId,
        status: o.status,
        subtotal: o.subtotal,
        discountAmount: o.discountAmount,
        deliveryFee: o.deliveryFee,
        totalAmount: o.totalAmount,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        trackingReference: o.trackingReference ?? null,
        promotionCode: o.promotionCode ?? null,
        assignedStaffId: o.assignedStaffId ?? null,
        internalNotes: o.internalNotes,
        cancellationOrReturnReason: o.cancellationOrReturnReason ?? null,
        whatsappHandoffAt: o.whatsappHandoffAt ?? null,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
      });
      for (const h of o.statusHistory) {
        insertHistory.run({
          id: h.id,
          orderId: o.id,
          fromStatus: h.fromStatus ?? null,
          toStatus: h.toStatus,
          actorId: h.actorId,
          actorName: h.actorName,
          note: h.note ?? null,
          timestamp: h.timestamp,
        });
      }
    }

    const insertOrderItem = db.prepare(
      `INSERT INTO order_items (id, order_id, product_id, variant_id, product_name, variant_label, sku, quantity, unit_price)
       VALUES (@id, @orderId, @productId, @variantId, @productName, @variantLabel, @sku, @quantity, @unitPrice)`
    );
    for (const oi of data.orderItems) {
      insertOrderItem.run(oi);
    }

    const insertMovement = db.prepare(
      `INSERT INTO inventory_movements (id, variant_id, quantity_change, reason, actor_id, actor_name, note, timestamp)
       VALUES (@id, @variantId, @quantityChange, @reason, @actorId, @actorName, @note, @timestamp)`
    );
    for (const m of data.inventoryMovements) {
      insertMovement.run({
        id: m.id,
        variantId: m.variantId,
        quantityChange: m.quantityChange,
        reason: m.reason,
        actorId: m.actorId,
        actorName: m.actorName,
        note: m.note ?? null,
        timestamp: m.timestamp,
      });
    }

    const insertPromo = db.prepare(
      `INSERT INTO promotions (id, code, description, discount_type, discount_value, min_order_amount, valid_from, valid_to, usage_limit, usage_count, is_active)
       VALUES (@id, @code, @description, @discountType, @discountValue, @minOrderAmount, @validFrom, @validTo, @usageLimit, @usageCount, @isActive)`
    );
    for (const pr of data.promotions) {
      insertPromo.run({
        id: pr.id,
        code: pr.code,
        description: pr.description,
        discountType: pr.discountType,
        discountValue: pr.discountValue,
        minOrderAmount: pr.minOrderAmount ?? null,
        validFrom: pr.validFrom,
        validTo: pr.validTo,
        usageLimit: pr.usageLimit,
        usageCount: pr.usageCount,
        isActive: pr.isActive ? 1 : 0,
      });
    }

    const sc = data.storeContent;
    db.prepare(
      `INSERT INTO store_content (id, banners_json, shipping_info, return_policy, contact_phone, whatsapp_order_number, contact_email, store_address, faqs_json)
       VALUES ('default', @bannersJson, @shippingInfo, @returnPolicy, @contactPhone, @whatsappOrderNumber, @contactEmail, @storeAddress, @faqsJson)`
    ).run({
      bannersJson: JSON.stringify(sc.banners),
      shippingInfo: sc.shippingInfo,
      returnPolicy: sc.returnPolicy,
      contactPhone: sc.contactPhone,
      whatsappOrderNumber: sc.whatsappOrderNumber,
      contactEmail: sc.contactEmail,
      storeAddress: sc.storeAddress,
      faqsJson: JSON.stringify(sc.faqs),
    });
  });

  tx();
}

/**
 * Returns the singleton local SQLite database instance, creating the schema and
 * seeding initial Albarakah Textile records automatically if empty.
 */
export function getDb(): Database.Database {
  if (globalForDb.__albarakahDb) {
    return globalForDb.__albarakahDb;
  }

  const configuredPath = process.env.DATABASE_PATH || "./data/albarakah.db";
  const resolvedPath = path.isAbsolute(configuredPath)
    ? configuredPath
    : path.join(/*turbopackIgnore: true*/ process.cwd(), configuredPath);

  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const db = new Database(resolvedPath);
  createSchema(db);

  const countRow = db
    .prepare("SELECT COUNT(*) as count FROM admin_users")
    .get() as { count: number };
  if (countRow.count === 0) {
    seedDatabase(db);
  }

  globalForDb.__albarakahDb = db;
  return db;
}

export function generateServerId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString("hex")}`;
}
