import type { Context } from "hono";
import type { z } from "zod";
import type { BusinessDTO, SessionUser } from "@pickapp/contracts";
import { getBusinessForUser } from "@/lib/data";
import { getSessionUser, requireSessionUser } from "@/lib/auth";

const STATUS_BY_ERROR: Record<string, number> = {
  UNAUTHENTICATED: 401,
  BUSINESS_NOT_FOUND: 404,
  PRODUCT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  LIVE_SESSION_NOT_FOUND: 404,
  PRODUCT_NOT_AVAILABLE: 409,
  INSUFFICIENT_STOCK: 409,
  INVALID_ORDER_TRANSITION: 409,
  ORDER_EMPTY: 400,
  INVALID_JSON: 400,
  CONVERSATION_NOT_FOUND: 404,
  LIVE_NOT_ACTIVE: 409,
  LIVE_VIDEO_NOT_CONFIGURED: 503,
  LLM_API_KEY_MISSING: 503,
  N8N_BASE_URL_MISSING: 503,
  AI_INVALID_JSON: 502,
};

export function errorStatus(message: string): number {
  if (message.startsWith("VALIDATION_ERROR")) return 400;
  return STATUS_BY_ERROR[message] ?? 500;
}

export const requireUser = (c: Context): Promise<SessionUser> => requireSessionUser(c);
export const optionalUser = (c: Context): Promise<SessionUser | null> => getSessionUser(c);

export async function requireBusiness(user: SessionUser): Promise<BusinessDTO> {
  const business = await getBusinessForUser(user);
  if (!business) throw new Error("BUSINESS_NOT_FOUND");
  return business;
}

export async function parseJson<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw new Error("INVALID_JSON");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new Error(`VALIDATION_ERROR:${parsed.error.issues.map((issue) => issue.path.join(".")).join(",")}`);
  }
  return parsed.data;
}
