import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { SessionUser } from "@pickapp/contracts";
import { env } from "@/lib/env";

export class BackendError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type GetOptions = { auth?: boolean };

/**
 * GET against apps/backend from a server component.
 * Returns null on 404. `auth: true` forwards the browser cookies (demo session
 * or Clerk `__session`) so the backend can identify the user.
 */
export async function backendGet<T>(path: string, { auth = false }: GetOptions = {}): Promise<T | null> {
  const headers: Record<string, string> = {};
  if (auth) {
    const cookie = (await cookies()).toString();
    if (cookie) headers.cookie = cookie;
  }
  const response = await fetch(`${env.backendUrl}/api${path}`, { headers, cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new BackendError(response.status, body?.error ?? `BACKEND_${response.status}`);
  }
  return (await response.json()) as T;
}

export type MeResponse = {
  user: SessionUser | null;
  data_mode: "demo" | "supabase" | null; // null when the backend is unreachable
  auth_mode: "demo" | "clerk";
};

export const getMe = cache(async (): Promise<MeResponse> => {
  try {
    const me = await backendGet<MeResponse>("/auth/me", { auth: true });
    if (me) return me;
  } catch {
    // backend unreachable: render the public shell instead of crashing
  }
  return { user: null, data_mode: null, auth_mode: env.authMode };
});

export async function getSessionUser(): Promise<SessionUser | null> {
  return (await getMe()).user;
}
