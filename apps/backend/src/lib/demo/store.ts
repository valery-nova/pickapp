import { env } from "@/lib/env";
import type { DemoDb } from "@pickapp/contracts";
import { MOCK_STORES, mockCoverUrl, mockLogoUrl, mockProductUrl, type MockStore } from "@/lib/demo/mock-catalog";

const globalKey = "__pickappDemoDb";

type DemoGlobal = typeof globalThis & { [globalKey]?: DemoDb };

function now() {
  return new Date().toISOString();
}

function id() {
  return crypto.randomUUID();
}

function emptyDb(): DemoDb {
  return {
    profiles: [],
    businesses: [],
    products: [],
    productImages: [],
    productVariants: [],
    inventory: [],
    inventoryMovements: [],
    inventoryReservations: [],
    customers: [],
    orders: [],
    orderItems: [],
    liveSessions: [],
    liveComments: [],
    conversations: [],
    messages: [],
    salesInsights: [],
    automationLogs: [],
    notificationPreferences: [],
  };
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const DAY_MS = 86_400_000;

/** Creates one showcase store (owner, business, catalog with images, inventory, a scheduled LIVE and sample orders). */
function seedStore(db: DemoDb, store: MockStore) {
  const timestamp = now();
  const profileId = id();
  const businessId = id();

  db.profiles.push({
    id: profileId,
    clerk_user_id: store.owner.clerkUserId,
    email: store.owner.email,
    full_name: store.owner.fullName,
    role: "entrepreneur",
    created_at: timestamp,
  });
  db.businesses.push({
    id: businessId,
    owner_profile_id: profileId,
    name: store.name,
    slug: store.slug,
    description: store.description,
    category: store.category,
    logo_url: mockLogoUrl(store.slug),
    cover_url: mockCoverUrl(store.slug),
    contact_email: store.contactEmail,
    contact_phone: store.contactPhone,
    status: "active",
    created_at: timestamp,
    updated_at: timestamp,
  });

  const productIds: string[] = [];
  for (const item of store.products) {
    const productId = id();
    productIds.push(productId);
    const imageUrl = mockProductUrl(store.slug, item.name);
    db.products.push({
      id: productId,
      business_id: businessId,
      name: item.name,
      slug: slugify(item.name),
      description: item.description,
      category: item.category,
      tags: item.tags,
      price: item.price,
      currency: "BOB",
      status: "published",
      featured: item.featured ?? false,
      ai_generated: false,
      created_at: timestamp,
      updated_at: timestamp,
    });
    db.productImages.push({
      id: id(),
      product_id: productId,
      storage_path: imageUrl,
      url: imageUrl,
      alt: item.name,
      sort_order: 0,
      created_at: timestamp,
    });
    for (const variant of item.variants ?? []) {
      db.productVariants.push({ id: id(), product_id: productId, name: variant, sku: null, price_override: null, created_at: timestamp });
    }
    db.inventory.push({
      id: id(),
      business_id: businessId,
      product_id: productId,
      quantity: item.stock,
      reserved_quantity: 0,
      low_stock_threshold: 3,
      updated_at: timestamp,
    });
  }

  db.notificationPreferences.push({
    id: id(),
    business_id: businessId,
    channel: "app",
    enabled: true,
    config: { email: store.contactEmail },
    updated_at: timestamp,
  });

  db.liveSessions.push({
    id: id(),
    business_id: businessId,
    title: store.liveTitle,
    description: "Transmisión en vivo con productos destacados y atención en tiempo real.",
    status: "scheduled",
    featured_product_ids: productIds.slice(0, store.slug === "casa-nova" ? productIds.length : 4),
    started_at: null,
    ended_at: null,
    created_at: timestamp,
  });

  db.automationLogs.push({
    id: id(),
    business_id: businessId,
    workflow: "inventory-automation",
    event: "demo_seed",
    status: "success",
    payload: { mode: "demo", seeded: true },
    created_at: timestamp,
  });

  // Sample orders. Stock numbers above are the quantities after those orders,
  // so only pending orders touch inventory (a long-lived reservation).
  store.orders.forEach((spec, index) => {
    const createdAt = new Date(Date.now() - spec.daysAgo * DAY_MS - 3_600_000).toISOString();
    const customerId = id();
    const orderId = id();
    db.customers.push({
      id: customerId,
      business_id: businessId,
      name: spec.customer.name,
      email: spec.customer.email,
      phone: spec.customer.phone,
      clerk_user_id: null,
      created_at: createdAt,
    });
    const lines = spec.items.map((line) => {
      const source = store.products[line.product];
      return { productId: productIds[line.product], name: source.name, price: source.price, quantity: line.quantity };
    });
    const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
    const paid = spec.status !== "pending" && spec.status !== "cancelled";
    db.orders.push({
      id: orderId,
      business_id: businessId,
      customer_id: customerId,
      status: spec.status,
      subtotal: total,
      total,
      currency: "BOB",
      idempotency_key: `seed-${store.slug}-${index}`,
      shipping_address: { city: "La Paz" },
      notes: spec.notes ?? null,
      created_at: createdAt,
      updated_at: createdAt,
      confirmed_at: paid ? createdAt : null,
      paid_at: paid ? createdAt : null,
    });
    for (const line of lines) {
      db.orderItems.push({
        id: id(),
        order_id: orderId,
        product_id: line.productId,
        product_name: line.name,
        unit_price: line.price,
        quantity: line.quantity,
      });
      if (spec.status === "pending") {
        const inventory = db.inventory.find((entry) => entry.product_id === line.productId);
        if (inventory) inventory.reserved_quantity += line.quantity;
        db.inventoryReservations.push({
          id: id(),
          business_id: businessId,
          product_id: line.productId,
          order_id: orderId,
          quantity: line.quantity,
          status: "active",
          expires_at: new Date(Date.now() + 30 * DAY_MS).toISOString(),
          created_at: createdAt,
        });
      }
    }
  });
}

function seedDemoDb(db: DemoDb) {
  for (const store of MOCK_STORES) seedStore(db, store);
}

const COLLECTIONS = Object.keys(emptyDb()) as Array<keyof DemoDb>;

/** Adds showcase stores that are missing and refreshes their product images (photos may have been downloaded since the last save). */
function topUpShowcase(db: DemoDb) {
  for (const store of MOCK_STORES) {
    const business = db.businesses.find((entry) => entry.slug === store.slug);
    if (!business) {
      seedStore(db, store);
      continue;
    }
    for (const product of store.products) {
      const row = db.products.find((entry) => entry.business_id === business.id && entry.name === product.name);
      const image = row ? db.productImages.find((entry) => entry.product_id === row.id) : undefined;
      if (image?.url.startsWith("/mock/")) {
        const url = mockProductUrl(store.slug, product.name);
        image.url = url;
        image.storage_path = url;
      }
    }
  }
}

/** Replaces the in-memory data with a saved snapshot. Returns false (changing nothing) when the snapshot is unusable. */
export function restoreDemoDb(saved: unknown): boolean {
  if (!saved || typeof saved !== "object") return false;
  const candidate = saved as Record<string, unknown>;
  if (!COLLECTIONS.every((key) => Array.isArray(candidate[key]))) return false;
  const db = saved as DemoDb;
  if (env.demoSeed) topUpShowcase(db);
  (globalThis as DemoGlobal)[globalKey] = db;
  return true;
}

export function getDemoDb(): DemoDb {
  const global = globalThis as DemoGlobal;
  if (!global[globalKey]) {
    global[globalKey] = emptyDb();
    if (env.demoSeed) seedDemoDb(global[globalKey]);
  }
  return global[globalKey];
}

export function resetDemoDb() {
  const global = globalThis as DemoGlobal;
  global[globalKey] = emptyDb();
  if (env.demoSeed) seedDemoDb(global[globalKey]);
  return getDemoDb();
}
