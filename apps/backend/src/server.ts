import { serve } from "@hono/node-server";

// Load .env.local when present (Node 24 built-in). Real env vars always win.
try {
  process.loadEnvFile(".env.local");
} catch {
  // no local env file, rely on the process environment
}

const { createApp } = await import("@/app");
const { env } = await import("@/lib/env");

serve({ fetch: createApp().fetch, port: env.port }, (info) => {
  console.log(`PICKAPP backend listening on http://localhost:${info.port} (data=${env.dataMode}, auth=${env.authMode})`);
});
