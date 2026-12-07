"use client";

import { useRealtimeRefresh } from "./use-realtime-refresh";

/** Refreshes the unread badge (and the Notifications page) when a notification arrives. */
export function LiveNotifications({ userId }: { userId: string }) {
  useRealtimeRefresh("notifications", `user_id=eq.${userId}`);
  return null;
}
