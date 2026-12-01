import { createClerkClient, verifyToken } from "@clerk/backend";
import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import type { SessionUser, UserRole } from "@pickapp/contracts";
import { env } from "@/lib/env";
import { getDemoDb } from "@/lib/demo/store";

export const DEMO_SESSION_COOKIE = "pickapp_demo_session";
const CLERK_COOKIE = "__session";

function roleFromMetadata(value: unknown): UserRole {
  return value === "entrepreneur" ? "entrepreneur" : "customer";
}

function bearerToken(c: Context): string | undefined {
  const header = c.req.header("authorization");
  if (!header) return undefined;
  const [scheme, token] = header.split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token : undefined;
}

async function getClerkSessionUser(c: Context): Promise<SessionUser | null> {
  if (!env.clerkSecretKey) return null;
  // Web sends the Clerk session cookie, the mobile app sends a Bearer token.
  const token = bearerToken(c) ?? getCookie(c, CLERK_COOKIE);
  if (!token) return null;
  const payload = await verifyToken(token, { secretKey: env.clerkSecretKey });
  if (!payload.sub) return null;
  const clerk = createClerkClient({ secretKey: env.clerkSecretKey });
  const user = await clerk.users.getUser(payload.sub);
  const email =
    user.primaryEmailAddress?.emailAddress ?? user.emailAddresses?.[0]?.emailAddress ?? "";
  const fullName =
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.username ||
    email ||
    "Usuario PICKAPP";
  return {
    id: payload.sub,
    clerk_user_id: payload.sub,
    email,
    full_name: fullName,
    role: roleFromMetadata(user.unsafeMetadata?.role),
    auth_mode: "clerk",
  };
}

function getDemoSessionUser(c: Context): SessionUser | null {
  const profileId = getCookie(c, DEMO_SESSION_COOKIE);
  if (!profileId) return null;
  const profile = getDemoDb().profiles.find((item) => item.id === profileId);
  if (!profile) return null;
  return {
    id: profile.id,
    clerk_user_id: profile.clerk_user_id,
    email: profile.email,
    full_name: profile.full_name,
    role: profile.role,
    auth_mode: "demo",
  };
}

export async function getSessionUser(c: Context): Promise<SessionUser | null> {
  if (env.authMode === "clerk") {
    try {
      return await getClerkSessionUser(c);
    } catch {
      return null;
    }
  }
  return getDemoSessionUser(c);
}

export async function requireSessionUser(c: Context): Promise<SessionUser> {
  const user = await getSessionUser(c);
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}
