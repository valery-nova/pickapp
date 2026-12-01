import crypto from "node:crypto";
import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import type { CatalogQuery, OrderStatus } from "@pickapp/contracts";
import { generateAssistantReply, generateProductDraft } from "@/lib/ai";
import { DEMO_SESSION_COOKIE } from "@/lib/auth";
import { optionalUser, parseJson, requireBusiness, requireUser } from "@/lib/api";
import { ORDER_RECEIPT_ALGORITHM, orderReceiptHash, orderReceiptPayload } from "@/lib/avalanche-fuji";
import { getOrderReceiptAnchor } from "@/lib/avalanche-fuji-anchoring";
import { appendAssistantExchange, assertConversationInBusiness, listConversationMessages } from "@/lib/conversations";
import * as data from "@/lib/data";
import { getDemoDb } from "@/lib/demo/store";
import { env } from "@/lib/env";
import { publishLiveEvent, subscribeLiveEvents } from "@/lib/live/events";
import { buildLiveSummary, isSessionOwner, postLiveComment } from "@/lib/live/service";
import { createLiveToken, liveVideoConfig } from "@/lib/live/video";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  assistantMessageSchema,
  businessSchema,
  businessUpdateSchema,
  demoAuthSchema,
  inventoryAdjustSchema,
  liveCommentSchema,
  liveSessionSchema,
  orderSchema,
  orderStatusSchema,
  productSchema,
  productUpdateSchema,
} from "@/lib/validation";

const MAX_BYTES = 5 * 1024 * 1024;
const BUCKET = "product-images";

const livePatchSchema = z.object({ status: z.enum(["scheduled", "live", "ended"]) });
const orderPatchSchema = z.object({ status: orderStatusSchema });

export const api = new Hono();

// --- health and session ---------------------------------------------------

api.get("/health", (c) =>
  c.json({
    ok: true,
    service: "pickapp-backend",
    dataMode: env.dataMode,
    authMode: env.authMode,
    llmConfigured: Boolean(env.llmApiKey),
    n8nConfigured: Boolean(env.n8nBaseUrl),
    liveVideoConfigured: Boolean(liveVideoConfig()),
  }),
);

api.get("/auth/me", async (c) =>
  c.json({ user: await optionalUser(c), data_mode: env.dataMode, auth_mode: env.authMode }),
);

api.post("/auth/demo", async (c) => {
  const input = await parseJson(c, demoAuthSchema);
  const db = getDemoDb();
  let profile = db.profiles.find((item) => item.email.toLowerCase() === input.email.toLowerCase() && item.role === input.role);
  if (!profile) {
    profile = {
      id: crypto.randomUUID(),
      clerk_user_id: `demo-${input.role}-${input.email.toLowerCase()}`,
      email: input.email.toLowerCase(),
      full_name: input.full_name,
      role: input.role,
      created_at: new Date().toISOString(),
    };
    db.profiles.push(profile);
  } else {
    profile.full_name = input.full_name;
  }
  setCookie(c, DEMO_SESSION_COOKIE, profile.id, { httpOnly: true, sameSite: "Lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
  return c.json({ user: { id: profile.id, email: profile.email, full_name: profile.full_name, role: profile.role, auth_mode: "demo" } });
});

api.delete("/auth/demo", (c) => {
  deleteCookie(c, DEMO_SESSION_COOKIE, { path: "/" });
  return c.json({ ok: true });
});

// --- businesses -----------------------------------------------------------

api.get("/businesses", async (c) => c.json({ businesses: await data.listBusinesses() }));

api.post("/businesses", async (c) => {
  const user = await requireUser(c);
  const input = await parseJson(c, businessSchema);
  return c.json({ business: await data.createBusiness(user, input) }, 201);
});

api.get("/businesses/me", async (c) => {
  try {
    const user = await requireUser(c);
    return c.json({ business: await data.getBusinessForUser(user) });
  } catch (error) {
    return c.json({ business: null, error: error instanceof Error ? error.message : "ERROR" }, 200);
  }
});

api.patch("/businesses/me", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  const input = await parseJson(c, businessUpdateSchema);
  return c.json({ business: await data.updateBusiness(user, input) });
});

// --- products and inventory -----------------------------------------------

api.get("/products", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  return c.json({ products: await data.listBusinessProducts(user) });
});

api.post("/products", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  const input = await parseJson(c, productSchema);
  return c.json({ product: await data.createProduct(user, input) }, 201);
});

api.post("/products/draft", async (c) => {
  const user = await requireUser(c);
  const business = await requireBusiness(user);
  const form = await c.req.formData();
  const file = form.get("file");
  const description = String(form.get("description") ?? "");
  if (!(file instanceof File)) return c.json({ error: "FILE_REQUIRED" }, 400);
  if (!file.type.startsWith("image/")) return c.json({ error: "INVALID_FILE_TYPE" }, 400);
  if (file.size > MAX_BYTES) return c.json({ error: "FILE_TOO_LARGE" }, 400);
  const buffer = Buffer.from(await file.arrayBuffer());
  const draft = await generateProductDraft({
    imageDataUrl: `data:${file.type};base64,${buffer.toString("base64")}`,
    fileName: file.name,
    description,
    businessCategory: business.category ?? undefined,
  });
  return c.json({ draft });
});

api.patch("/products/:id", async (c) => {
  const user = await requireUser(c);
  const input = await parseJson(c, productUpdateSchema);
  return c.json({ product: await data.updateProduct(user, c.req.param("id"), input) });
});

api.get("/inventory", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  return c.json({ inventory: await data.getInventory(user) });
});

api.post("/inventory/adjust", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  const input = await parseJson(c, inventoryAdjustSchema);
  return c.json({ inventory: await data.adjustInventory(user, input.product_id, input.delta, input.reason) });
});

api.post("/upload", async (c) => {
  const user = await requireUser(c);
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return c.json({ error: "FILE_REQUIRED" }, 400);
  if (!file.type.startsWith("image/")) return c.json({ error: "INVALID_FILE_TYPE" }, 400);
  if (file.size > MAX_BYTES) return c.json({ error: "FILE_TOO_LARGE" }, 400);

  if (env.dataMode === "supabase") {
    const supabase = getSupabaseServerClient();
    const path = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error(error.message);
    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return c.json({ url: pub.publicUrl, provider: "supabase-storage" });
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  return c.json({ url: `data:${file.type};base64,${buffer.toString("base64")}`, provider: "demo-data-url" });
});

// --- public storefront ----------------------------------------------------

api.get("/stores/:slug/catalog", async (c) => {
  const business = await data.getBusinessBySlug(c.req.param("slug"));
  if (!business) return c.json({ error: "BUSINESS_NOT_FOUND" }, 404);
  const q = c.req.query();
  const query: CatalogQuery = {
    q: q.q ?? undefined,
    category: q.category ?? undefined,
    inStock: q.inStock === "1",
    featured: q.featured === "1",
  };
  const [products, liveSessions] = await Promise.all([
    data.getStoreCatalog(business.id, query),
    data.listPublicLiveSessions(business.id),
  ]);
  return c.json({ business, products, live_sessions: liveSessions });
});

api.get("/stores/:slug/products/:id", async (c) => {
  const business = await data.getBusinessBySlug(c.req.param("slug"));
  if (!business) return c.json({ error: "BUSINESS_NOT_FOUND" }, 404);
  const product = await data.getStoreProduct(business.id, c.req.param("id"));
  if (!product) return c.json({ error: "PRODUCT_NOT_FOUND" }, 404);
  return c.json({ business, product });
});

// --- orders ---------------------------------------------------------------

api.post("/orders", async (c) => {
  const user = await optionalUser(c);
  const input = await parseJson(c, orderSchema);
  if (user?.clerk_user_id) input.customer.clerk_user_id = user.clerk_user_id;
  return c.json({ order: await data.createOrder(input) }, 201);
});

api.get("/orders", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  const status = c.req.query("status");
  const parsed = status ? orderStatusSchema.safeParse(status) : null;
  return c.json({ orders: await data.listOrders(user, parsed?.success ? (parsed.data as OrderStatus) : undefined) });
});

api.patch("/orders/:id", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  const input = await parseJson(c, orderPatchSchema);
  return c.json({ order: await data.updateOrderStatus(user, c.req.param("id"), input.status) });
});

api.get("/orders/:id/receipt", async (c) => {
  const user = await requireUser(c);
  const order = await data.getOrder(user, c.req.param("id"));
  return c.json({
    receipt: {
      algorithm: ORDER_RECEIPT_ALGORITHM,
      hash: orderReceiptHash(order),
      payload: orderReceiptPayload(order),
      avalanche_fuji: await getOrderReceiptAnchor(order),
    },
  });
});

// --- dashboard and analytics ---------------------------------------------

api.get("/dashboard", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  return c.json({ metrics: await data.getDashboardMetrics(user) });
});

api.get("/analytics", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  const days = Number(c.req.query("days") ?? 30);
  return c.json({ report: await data.getAnalyticsReport(user, Number.isFinite(days) ? days : 30) });
});

// --- LIVE -----------------------------------------------------------------

api.get("/live/public", async (c) => {
  const slug = c.req.query("business");
  if (!slug) return c.json({ error: "BUSINESS_REQUIRED" }, 400);
  const business = await data.getBusinessBySlug(slug);
  if (!business) return c.json({ error: "BUSINESS_NOT_FOUND" }, 404);
  return c.json({ sessions: await data.listPublicLiveSessions(business.id) });
});

api.get("/live/sessions", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  return c.json({ sessions: await data.listLiveSessions(user) });
});

api.post("/live/sessions", async (c) => {
  const user = await requireUser(c);
  await requireBusiness(user);
  const input = await parseJson(c, liveSessionSchema);
  return c.json({ session: await data.createLiveSession(user, input) }, 201);
});

api.get("/live/sessions/:id", async (c) => {
  const session = await data.getLiveSessionById(c.req.param("id"));
  if (!session) return c.json({ error: "LIVE_SESSION_NOT_FOUND" }, 404);
  const business = await data.getBusinessById(session.business_id);
  if (!business) return c.json({ error: "BUSINESS_NOT_FOUND" }, 404);
  return c.json({ session, business });
});

api.patch("/live/sessions/:id", async (c) => {
  const user = await requireUser(c);
  const input = await parseJson(c, livePatchSchema);
  const session = await data.updateLiveSessionStatus(user, c.req.param("id"), input.status);
  publishLiveEvent(session.id, { type: "status", status: session.status });
  return c.json({ session });
});

api.get("/live/sessions/:id/comments", async (c) =>
  c.json({ comments: await data.listLiveComments(c.req.param("id")) }),
);

api.post("/live/sessions/:id/comments", async (c) => {
  const body = await parseJson(c, liveCommentSchema);
  const comment = await postLiveComment({
    sessionId: c.req.param("id"),
    customerName: body.customer_name,
    message: body.message,
    productId: body.product_id,
  });
  return c.json({ comment }, 201);
});

// Server-sent events: new comments and status changes for everyone; buying intents only for the owner.
api.get("/live/sessions/:id/events", async (c) => {
  const sessionId = c.req.param("id");
  const session = await data.getLiveSessionById(sessionId);
  if (!session) return c.json({ error: "LIVE_SESSION_NOT_FOUND" }, 404);
  const host = await isSessionOwner(await optionalUser(c), session);
  return streamSSE(c, async (stream) => {
    const unsubscribe = subscribeLiveEvents(sessionId, (event) => {
      if (event.type === "intent" && !host) return;
      void stream.writeSSE({ event: event.type, data: JSON.stringify(event) }).catch(() => undefined);
    });
    stream.onAbort(unsubscribe);
    await stream.writeSSE({ event: "ready", data: JSON.stringify({ status: session.status, host }) });
    while (!stream.aborted && !stream.closed) {
      await stream.sleep(25_000);
      await stream.writeSSE({ event: "ping", data: "{}" });
    }
    unsubscribe();
  });
});

api.post("/live/sessions/:id/token", async (c) => {
  const session = await data.getLiveSessionById(c.req.param("id"));
  if (!session) return c.json({ error: "LIVE_SESSION_NOT_FOUND" }, 404);
  const user = await optionalUser(c);
  const host = await isSessionOwner(user, session);
  if (!host && session.status !== "live") return c.json({ error: "LIVE_NOT_ACTIVE" }, 409);
  const body = await c.req.json().catch(() => ({}));
  const requestedName = typeof body?.customer_name === "string" ? body.customer_name.trim().slice(0, 80) : "";
  const token = await createLiveToken({
    sessionId: session.id,
    identity: host ? `host-${user!.id}` : `viewer-${crypto.randomUUID()}`,
    name: host ? user!.full_name : requestedName || user?.full_name || "Cliente",
    role: host ? "host" : "viewer",
  });
  return c.json(token);
});

api.get("/live/sessions/:id/summary", async (c) => {
  const user = await requireUser(c);
  return c.json({ summary: await buildLiveSummary(user, c.req.param("id")) });
});

// --- assistant ------------------------------------------------------------

api.post("/assistant", async (c) => {
  const user = await optionalUser(c);
  const input = await parseJson(c, assistantMessageSchema);
  const business = await data.getBusinessBySlug(input.business_slug);
  if (!business) return c.json({ error: "BUSINESS_NOT_FOUND" }, 404);
  if (input.conversation_id) await assertConversationInBusiness(input.conversation_id, business.id);
  const [catalog, history] = await Promise.all([
    data.getAssistantCatalog(business.id),
    input.conversation_id ? listConversationMessages(input.conversation_id) : Promise.resolve([]),
  ]);
  const reply = await generateAssistantReply({
    business,
    catalog,
    history: history.map((message) => ({ role: message.role === "assistant" ? "assistant" : "customer", content: message.content })),
    message: input.message,
    customerName: input.customer_name,
  });
  const saved = await appendAssistantExchange({
    businessId: business.id,
    conversationId: input.conversation_id,
    customerName: input.customer_name || user?.full_name,
    customerEmail: input.customer_email || user?.email,
    clerkUserId: user?.clerk_user_id ?? undefined,
    channel: "assistant",
    userMessage: input.message,
    assistantReply: reply.reply,
    referencedProductIds: reply.referenced_product_ids,
  });
  return c.json({
    conversation_id: saved.conversationId,
    reply: reply.reply,
    intent: reply.intent,
    referenced_product_ids: reply.referenced_product_ids,
    provider: reply.provider,
    model: reply.model ?? null,
  });
});
