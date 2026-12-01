import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { LiveEventDTO, SessionUser } from "@pickapp/contracts";

type Store = typeof import("@/lib/demo/store");
type Data = typeof import("@/lib/data");
type Service = typeof import("@/lib/live/service");
type Events = typeof import("@/lib/live/events");
type Video = typeof import("@/lib/live/video");

let store: Store;
let data: Data;
let service: Service;
let events: Events;
let video: Video;

const owner: SessionUser = {
  id: "user-test",
  clerk_user_id: "demo-entrepreneur",
  email: "demo@pickapp.local",
  full_name: "Demo Emprendedora",
  role: "entrepreneur",
  auth_mode: "demo",
};

const stranger: SessionUser = { ...owner, id: "other", clerk_user_id: "demo-other", email: "other@pickapp.local" };

function decodeJwt(token: string) {
  return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
}

async function waitFor<T>(read: () => T | undefined, timeoutMs = 2000): Promise<T> {
  const start = Date.now();
  for (;;) {
    const value = read();
    if (value !== undefined) return value;
    if (Date.now() - start > timeoutMs) throw new Error("timeout waiting for event");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

async function liveSession() {
  const products = await data.listBusinessProducts(owner);
  const featured = products.find((product) => product.status === "published")!;
  const session = await data.createLiveSession(owner, { title: "Colección verano", featured_product_ids: [featured.id] });
  await data.updateLiveSessionStatus(owner, session.id, "live");
  return { session: (await data.getLiveSessionById(session.id))!, featured };
}

beforeAll(async () => {
  process.env.PICKAPP_DATA_MODE = "demo";
  process.env.PICKAPP_AUTH_MODE = "demo";
  process.env.PICKAPP_DEMO_SEED = "true";
  delete process.env.PICKAPP_LLM_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  store = await import("@/lib/demo/store");
  data = await import("@/lib/data");
  service = await import("@/lib/live/service");
  events = await import("@/lib/live/events");
  video = await import("@/lib/live/video");
});

beforeEach(() => {
  store.resetDemoDb();
  service.resetCopilotThrottle();
  delete process.env.LIVEKIT_URL;
  delete process.env.LIVEKIT_API_KEY;
  delete process.env.LIVEKIT_API_SECRET;
});

describe("copilot gating", () => {
  it("answers questions and tagged products, ignores small talk", () => {
    expect(service.shouldCopilotReply("¿Tienes este vestido en talla M?")).toBe(true);
    expect(service.shouldCopilotReply("cuanto cuesta")).toBe(true);
    expect(service.shouldCopilotReply("hola", "p1")).toBe(true);
    expect(service.shouldCopilotReply("qué linda colección")).toBe(false);
  });

  it("caps replies per session in a rolling window", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 10; i++) expect(service.allowCopilotReply("s1", t0 + i)).toBe(true);
    expect(service.allowCopilotReply("s1", t0 + 100)).toBe(false);
    expect(service.allowCopilotReply("s2", t0 + 100)).toBe(true);
    expect(service.allowCopilotReply("s1", t0 + 61_000)).toBe(true);
  });
});

describe("video tokens", () => {
  it("refuses to mint tokens without provider config", async () => {
    expect(video.liveVideoConfig()).toBeNull();
    await expect(video.createLiveToken({ sessionId: "s", identity: "i", name: "n", role: "host" })).rejects.toThrow("LIVE_VIDEO_NOT_CONFIGURED");
  });

  it("gives the host publish rights and viewers subscribe-only", async () => {
    process.env.LIVEKIT_URL = "wss://example.livekit.test";
    process.env.LIVEKIT_API_KEY = "devkey";
    process.env.LIVEKIT_API_SECRET = "a-long-enough-secret-for-hs256-signing";
    const host = await video.createLiveToken({ sessionId: "abc", identity: "host-1", name: "Ana", role: "host" });
    const viewer = await video.createLiveToken({ sessionId: "abc", identity: "viewer-1", name: "Luz", role: "viewer" });

    expect(host.room).toBe("live-abc");
    expect(host.url).toBe("wss://example.livekit.test");
    expect(decodeJwt(host.token).video).toMatchObject({ room: "live-abc", roomJoin: true, canPublish: true });
    expect(decodeJwt(viewer.token).video).toMatchObject({ room: "live-abc", roomJoin: true, canPublish: false, canSubscribe: true });
    expect(decodeJwt(viewer.token).sub).toBe("viewer-1");
  });
});

describe("live comments and copilot", () => {
  it("publishes a comment and the copilot answers with catalog data", async () => {
    const { session, featured } = await liveSession();
    const received: LiveEventDTO[] = [];
    const unsubscribe = events.subscribeLiveEvents(session.id, (event) => received.push(event));

    const comment = await service.postLiveComment({
      sessionId: session.id,
      customerName: "Lucía",
      message: `¿Tienen ${featured.name}?`,
      productId: featured.id,
    });
    expect(comment.product_name).toBe(featured.name);

    const assistant = await waitFor(() =>
      received.find((event) => event.type === "comment" && event.comment.customer_name === service.ASSISTANT_COMMENT_NAME),
    );
    unsubscribe();
    expect(assistant.type === "comment" && assistant.comment.message).toContain(featured.name);
    expect(received[0]).toMatchObject({ type: "comment", comment: { customer_name: "Lucía" } });
  });

  it("does not run the copilot when the live is not active", async () => {
    const { session } = await liveSession();
    await data.updateLiveSessionStatus(owner, session.id, "ended");
    const received: LiveEventDTO[] = [];
    events.subscribeLiveEvents(session.id, (event) => received.push(event));

    await service.postLiveComment({ sessionId: session.id, customerName: "Lucía", message: "¿Hay stock?" });
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(received.filter((event) => event.type === "comment")).toHaveLength(1);
  });

  it("rejects comments for unknown sessions", async () => {
    await expect(service.postLiveComment({ sessionId: "nope", customerName: "A", message: "hola" })).rejects.toThrow("LIVE_SESSION_NOT_FOUND");
  });

  it("records a buying intent for the owner and shows it in the summary", async () => {
    const { session, featured } = await liveSession();
    const received: LiveEventDTO[] = [];
    events.subscribeLiveEvents(session.id, (event) => received.push(event));

    await service.postLiveComment({
      sessionId: session.id,
      customerName: "Lucía",
      message: `Quiero comprar 2 ${featured.name}`,
      productId: featured.id,
    });
    await waitFor(() => received.find((event) => event.type === "intent"));

    const summary = await service.buildLiveSummary(owner, session.id);
    expect(summary.intents).toHaveLength(1);
    expect(summary.intents[0]).toMatchObject({ type: "order_intent", customer_name: "Lucía", product_id: featured.id, quantity: 2 });
    expect(summary.pending_followups).toHaveLength(1);
    expect(summary.customer_comments).toBe(1);
    expect(summary.assistant_replies).toBe(1);
    expect(summary.top_products[0]).toMatchObject({ product_id: featured.id });
    expect(summary.orders_count).toBe(0);
    expect(summary.recommendations.join(" ")).toContain("1 oportunidad sin pedido registrado");
  });

  it("counts orders placed during the live and clears the follow-up", async () => {
    const { session, featured } = await liveSession();
    const received: LiveEventDTO[] = [];
    events.subscribeLiveEvents(session.id, (event) => received.push(event));
    await service.postLiveComment({ sessionId: session.id, customerName: "Lucía", message: `Quiero ${featured.name}`, productId: featured.id });
    await waitFor(() => received.find((event) => event.type === "intent"));

    const business = (await data.getBusinessForUser(owner))!;
    await data.createOrder({
      business_slug: business.slug,
      customer: { name: "lucía" },
      items: [{ product_id: featured.id, quantity: 1 }],
      idempotency_key: "idem-live-order-0001",
    });
    await data.updateLiveSessionStatus(owner, session.id, "ended");

    const summary = await service.buildLiveSummary(owner, session.id);
    expect(summary.orders_count).toBe(1);
    expect(summary.orders_total).toBeGreaterThan(0);
    expect(summary.pending_followups).toHaveLength(0);
    expect(summary.duration_minutes).not.toBeNull();
  });

  it("keeps summaries private to the owning business", async () => {
    const { session } = await liveSession();
    await expect(service.buildLiveSummary(stranger, session.id)).rejects.toThrow();
  });

  it("detects the session owner", async () => {
    const { session } = await liveSession();
    expect(await service.isSessionOwner(owner, session)).toBe(true);
    expect(await service.isSessionOwner(null, session)).toBe(false);
  });
});
