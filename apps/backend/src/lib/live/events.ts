import { EventEmitter } from "node:events";
import type { LiveEventDTO } from "@pickapp/contracts";

/**
 * In-process pub/sub for LIVE sessions. Good for a single backend instance.
 * Running several instances needs a shared channel (Supabase Realtime or Redis) behind this same API.
 */
const bus = new EventEmitter();
bus.setMaxListeners(0);

export function publishLiveEvent(sessionId: string, event: LiveEventDTO) {
  bus.emit(sessionId, event);
}

export function subscribeLiveEvents(sessionId: string, listener: (event: LiveEventDTO) => void): () => void {
  bus.on(sessionId, listener);
  return () => bus.off(sessionId, listener);
}

export function liveSubscriberCount(sessionId: string) {
  return bus.listenerCount(sessionId);
}
