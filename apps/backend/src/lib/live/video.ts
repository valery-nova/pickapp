import { AccessToken } from "livekit-server-sdk";
import type { LiveTokenDTO } from "@pickapp/contracts";

/** LiveKit is the video provider. Everything provider-specific stays in this file. */
export function liveVideoConfig() {
  const url = process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
  return url && apiKey && apiSecret ? { url, apiKey, apiSecret } : null;
}

export function liveRoomName(sessionId: string) {
  return `live-${sessionId}`;
}

export async function createLiveToken(input: {
  sessionId: string;
  identity: string;
  name: string;
  role: "host" | "viewer";
}): Promise<LiveTokenDTO> {
  const config = liveVideoConfig();
  if (!config) throw new Error("LIVE_VIDEO_NOT_CONFIGURED");
  const room = liveRoomName(input.sessionId);
  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity: input.identity,
    name: input.name,
    ttl: "4h",
  });
  token.addGrant({
    room,
    roomJoin: true,
    canSubscribe: true,
    // Viewers only watch; chat goes through the API so the copilot and moderation see every message.
    canPublish: input.role === "host",
    canPublishData: false,
  });
  return { provider: "livekit", url: config.url, token: await token.toJwt(), room, role: input.role };
}
