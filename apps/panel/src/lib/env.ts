import "server-only";

// The panel only needs to know which sign-in UI to render. Everything else
// (data mode, secrets, AI, Supabase) lives in apps/backend.
// PICKAPP_AUTH_MODE must have the same value in both apps.
const hasClerk = Boolean(
  process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);

export const env = {
  authMode:
    process.env.PICKAPP_AUTH_MODE === "clerk" ||
    (process.env.PICKAPP_AUTH_MODE !== "demo" && hasClerk)
      ? "clerk"
      : "demo",
  backendUrl: process.env.BACKEND_URL ?? "http://localhost:4000",
} as const;
