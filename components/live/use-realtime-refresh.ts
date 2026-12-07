"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type LiveStatus = "connecting" | "live" | "reconnecting";

/**
 * Re-fetch the current page from the server whenever a row of `table` matching `filter`
 * changes. The event is only a signal; its payload is ignored (docs/DECISIONS.md "Live updates").
 * router.refresh() keeps client state, so text typed into open forms survives.
 */
export function useRealtimeRefresh(table: string, filter: string): LiveStatus {
  const router = useRouter();
  const [status, setStatus] = useState<LiveStatus>("connecting");

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let wasDown = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 300); // one refresh per burst of changes
    };
    const channel = supabase
      .channel(`${table}:${filter}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter },
        refresh,
      );
    // Make sure the socket carries the signed-in user's token before joining (RLS decides delivery).
    void supabase.realtime.setAuth().then(() =>
      channel.subscribe((s) => {
        if (s === "SUBSCRIBED") {
          if (wasDown) refresh(); // catch up on anything missed while disconnected
          wasDown = false;
          setStatus("live");
        } else if (
          s === "CHANNEL_ERROR" ||
          s === "TIMED_OUT" ||
          s === "CLOSED"
        ) {
          wasDown = true;
          setStatus("reconnecting");
        }
      }),
    );
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [table, filter, router]);

  return status;
}
