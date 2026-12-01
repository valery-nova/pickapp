import type {
  LiveCommentDTO,
  LiveIntentDTO,
  LiveIntentType,
  LiveSessionDTO,
  LiveSummaryDTO,
  SessionUser,
} from "@pickapp/contracts";
import { generateAssistantReply } from "@/lib/ai";
import { appendAssistantExchange } from "@/lib/conversations";
import * as data from "@/lib/data";
import { publishLiveEvent } from "@/lib/live/events";

export const ASSISTANT_COMMENT_NAME = "Asistente PICKAPP";

const QUESTION_HINTS = /\?|¿|talla|precio|cu[aá]nto|stock|disponible|\bhay\b|tienen|tienes|color|medida|env[ií]o|entrega|quiero|compro|reserv/i;
const COPILOT_MAX_REPLIES = 10;
const COPILOT_WINDOW_MS = 60_000;
const replyTimes = new Map<string, number[]>();

/** Only questions and tagged products reach the copilot, so small talk does not spend LLM calls. */
export function shouldCopilotReply(message: string, productId?: string | null): boolean {
  return Boolean(productId) || QUESTION_HINTS.test(message);
}

/** Per-session cap on copilot replies in a rolling window. */
export function allowCopilotReply(sessionId: string, nowMs = Date.now()): boolean {
  const recent = (replyTimes.get(sessionId) ?? []).filter((time) => nowMs - time < COPILOT_WINDOW_MS);
  if (recent.length >= COPILOT_MAX_REPLIES) {
    replyTimes.set(sessionId, recent);
    return false;
  }
  recent.push(nowMs);
  replyTimes.set(sessionId, recent);
  return true;
}

export function resetCopilotThrottle() {
  replyTimes.clear();
}

export async function isSessionOwner(user: SessionUser | null, session: LiveSessionDTO): Promise<boolean> {
  if (!user) return false;
  try {
    const business = await data.getBusinessForUser(user);
    return business?.id === session.business_id;
  } catch {
    return false;
  }
}

async function productName(businessId: string, productId: string | null): Promise<string | null> {
  if (!productId) return null;
  return (await data.getStoreProduct(businessId, productId))?.name ?? null;
}

/**
 * Stores a viewer comment, pushes it to subscribers and, when it looks like a
 * question during a live session, lets the copilot answer in the background.
 */
export async function postLiveComment(input: {
  sessionId: string;
  customerName: string;
  message: string;
  productId?: string | null;
}): Promise<LiveCommentDTO> {
  const session = await data.getLiveSessionById(input.sessionId);
  if (!session) throw new Error("LIVE_SESSION_NOT_FOUND");
  const saved = await data.addLiveComment({
    live_session_id: input.sessionId,
    customer_name: input.customerName,
    message: input.message,
    product_id: input.productId ?? null,
  });
  const base = saved as Omit<LiveCommentDTO, "product_name">;
  const comment: LiveCommentDTO = { ...base, product_name: await productName(session.business_id, base.product_id) };
  publishLiveEvent(session.id, { type: "comment", comment });
  if (session.status === "live" && comment.customer_name !== ASSISTANT_COMMENT_NAME) {
    void runCopilot(session, comment).catch((error) => console.error("live copilot failed", error));
  }
  return comment;
}

/** Exported for tests; production code reaches it through postLiveComment. */
export async function runCopilot(session: LiveSessionDTO, comment: LiveCommentDTO): Promise<LiveCommentDTO | null> {
  if (!shouldCopilotReply(comment.message, comment.product_id)) return null;
  if (!allowCopilotReply(session.id)) return null;
  const business = await data.getBusinessById(session.business_id);
  if (!business) return null;

  const catalog = await data.getAssistantCatalog(business.id);
  const featured = new Set(session.featured_product_ids);
  // Featured products first: the host is presenting them right now.
  const ordered = [...catalog].sort((a, b) => Number(featured.has(b.id)) - Number(featured.has(a.id)));
  const recent = (await data.listLiveComments(session.id)).slice(-8, -1);
  const history = recent.map((item) => ({
    role: item.customer_name === ASSISTANT_COMMENT_NAME ? ("assistant" as const) : ("customer" as const),
    content: item.message,
  }));
  const tagged = comment.product_name ? ` (sobre el producto: ${comment.product_name})` : "";

  const reply = await generateAssistantReply({
    business,
    catalog: ordered,
    history,
    message: `${comment.message}${tagged}`,
    customerName: comment.customer_name,
  });

  const catalogIds = new Set(catalog.map((item) => item.id));
  const referenced = [reply.intent.product_id, comment.product_id, ...reply.referenced_product_ids].find(
    (value): value is string => Boolean(value) && catalogIds.has(value as string),
  );
  const saved = await data.addLiveComment({
    live_session_id: session.id,
    customer_name: ASSISTANT_COMMENT_NAME,
    message: reply.reply,
    product_id: referenced ?? null,
  });
  const savedBase = saved as Omit<LiveCommentDTO, "product_name">;
  const assistantComment: LiveCommentDTO = {
    ...savedBase,
    product_name: catalog.find((item) => item.id === savedBase.product_id)?.name ?? null,
  };
  publishLiveEvent(session.id, { type: "comment", comment: assistantComment });

  await appendAssistantExchange({
    businessId: business.id,
    channel: "live",
    customerName: comment.customer_name,
    userMessage: comment.message,
    assistantReply: reply.reply,
    referencedProductIds: reply.referenced_product_ids,
  }).catch((error) => console.error("live conversation not saved", error));

  if (reply.intent.type === "order_intent" || reply.intent.type === "handoff") {
    const intent: LiveIntentDTO = {
      type: reply.intent.type as LiveIntentType,
      customer_name: comment.customer_name,
      message: comment.message,
      product_id: referenced ?? null,
      product_name: assistantComment.product_name,
      quantity: reply.intent.quantity,
      created_at: new Date().toISOString(),
    };
    await data.logAutomation({
      business_id: business.id,
      workflow: "live-interactions",
      event: "live.intent",
      payload: { live_session_id: session.id, ...intent },
    });
    publishLiveEvent(session.id, { type: "intent", intent });
  }
  return assistantComment;
}

function toIntent(payload: Record<string, unknown>): LiveIntentDTO {
  return {
    type: payload.type === "handoff" ? "handoff" : "order_intent",
    customer_name: String(payload.customer_name ?? "Cliente"),
    message: String(payload.message ?? ""),
    product_id: typeof payload.product_id === "string" ? payload.product_id : null,
    product_name: typeof payload.product_name === "string" ? payload.product_name : null,
    quantity: typeof payload.quantity === "number" ? payload.quantity : null,
    created_at: String(payload.created_at ?? ""),
  };
}

/** Deterministic post-LIVE report: counts and rules only, no generated claims. */
export async function buildLiveSummary(user: SessionUser, sessionId: string): Promise<LiveSummaryDTO> {
  const sessions = await data.listLiveSessions(user);
  const session = sessions.find((item) => item.id === sessionId);
  if (!session) throw new Error("LIVE_SESSION_NOT_FOUND");

  const [comments, intentLogs, orders] = await Promise.all([
    data.listLiveComments(session.id),
    data.listAutomationEvents(session.business_id, "live.intent", session.id),
    data.listOrders(user),
  ]);
  const intents = intentLogs.map((log) => toIntent(log.payload));
  const customerComments = comments.filter((item) => item.customer_name !== ASSISTANT_COMMENT_NAME);

  const mentions = new Map<string, { name: string; mentions: number }>();
  const mention = (productId: string | null, name: string | null) => {
    if (!productId) return;
    const entry = mentions.get(productId) ?? { name: name ?? "Producto", mentions: 0 };
    entry.mentions += 1;
    mentions.set(productId, entry);
  };
  for (const item of customerComments) mention(item.product_id, item.product_name);
  for (const intent of intents) mention(intent.product_id, intent.product_name);
  const topProducts = [...mentions.entries()]
    .map(([product_id, value]) => ({ product_id, name: value.name, mentions: value.mentions }))
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 5);

  const startMs = session.started_at ? Date.parse(session.started_at) : null;
  const endMs = session.ended_at ? Date.parse(session.ended_at) : Date.now();
  const liveOrders =
    startMs === null
      ? []
      : orders.filter((order) => {
          const created = Date.parse(order.created_at);
          return created >= startMs && created <= endMs && order.status !== "cancelled" && order.status !== "expired";
        });
  const buyers = new Set(liveOrders.map((order) => (order.customer_name ?? "").trim().toLowerCase()));
  const pendingFollowups = intents.filter((intent) => !buyers.has(intent.customer_name.trim().toLowerCase()));

  const recommendations: string[] = [];
  if (customerComments.length === 0) {
    recommendations.push("No hubo comentarios: anuncia el LIVE con anticipación y destaca 2 o 3 productos.");
  }
  if (topProducts[0]) {
    recommendations.push(`Vuelve a promocionar "${topProducts[0].name}": fue lo más consultado (${topProducts[0].mentions}).`);
  }
  if (pendingFollowups.length > 0) {
    const count = pendingFollowups.length;
    recommendations.push(
      `Tienes ${count} ${count === 1 ? "oportunidad sin pedido registrado" : "oportunidades sin pedido registrado"}: escribe para cerrar la venta.`,
    );
  }
  if (customerComments.length > 0 && liveOrders.length === 0) {
    recommendations.push("Hubo interacción pero ningún pedido: revisa precio y stock de los productos más consultados.");
  }

  return {
    session_id: session.id,
    title: session.title,
    status: session.status,
    started_at: session.started_at,
    ended_at: session.ended_at,
    duration_minutes: startMs === null ? null : Math.max(0, Math.round((endMs - startMs) / 60_000)),
    comments_total: comments.length,
    customer_comments: customerComments.length,
    assistant_replies: comments.length - customerComments.length,
    top_products: topProducts,
    intents,
    pending_followups: pendingFollowups,
    orders_count: liveOrders.length,
    orders_total: liveOrders.reduce((sum, order) => sum + order.total, 0),
    currency: liveOrders[0]?.currency ?? "BOB",
    recommendations,
  };
}
