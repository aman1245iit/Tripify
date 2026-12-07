import { io } from "next/cache";
import { cache } from "react";
import { formatMinor } from "@/lib/finance/money";
import {
  notificationText,
  type NotificationKind,
} from "@/lib/notification-text";
import { createClient } from "@/lib/supabase/server";

export type NotificationItem = {
  id: string;
  text: string;
  tripName: string;
  href: string;
  createdAt: string;
  read: boolean;
};

const LIMIT = 100;

/** The caller's latest notifications, newest first (RLS: own rows only). */
export async function listNotifications(): Promise<NotificationItem[]> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims.sub;
  const { data, error } = await supabase
    .from("notifications")
    .select(
      "id, kind, trip_id, expense_id, created_at, read_at, actor:users!notifications_actor_id_fkey(display_name), trip:trips(name, base_currency), expense:expenses(title), payment:settlement_transfers(amount, from_user, to_user)",
    )
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) throw new Error("Could not load notifications");

  type Row = {
    id: string;
    kind: NotificationKind;
    trip_id: string;
    expense_id: string | null;
    created_at: string;
    read_at: string | null;
    actor: { display_name: string } | null;
    trip: { name: string; base_currency: string } | null;
    expense: { title: string } | null;
    payment: { amount: number; from_user: string; to_user: string } | null;
  };
  const rows = data as unknown as Row[];

  // Names for payment parties (the reader becomes "you").
  const ids = [
    ...new Set(
      rows.flatMap((r) =>
        r.payment ? [r.payment.from_user, r.payment.to_user] : [],
      ),
    ),
  ];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: users } = await supabase
      .from("users")
      .select("id, display_name")
      .in("id", ids);
    for (const u of users ?? []) names.set(u.id, u.display_name);
  }
  const who = (id: string) =>
    id === me ? "you" : (names.get(id) ?? "a former traveller");

  return rows.map((r) => ({
    id: r.id,
    text: notificationText({
      kind: r.kind,
      actor: r.actor?.display_name ?? "Someone",
      expense: r.expense?.title,
      payment:
        r.payment && r.trip
          ? {
              from: who(r.payment.from_user),
              to: who(r.payment.to_user),
              amount: formatMinor(r.payment.amount, r.trip.base_currency),
            }
          : null,
    }),
    tripName: r.trip?.name ?? "A trip",
    href: r.expense_id
      ? `/trips/${r.trip_id}/expenses/${r.expense_id}`
      : r.kind.startsWith("payment")
        ? `/trips/${r.trip_id}/balances`
        : r.kind.startsWith("member")
          ? `/trips/${r.trip_id}/members`
          : `/trips/${r.trip_id}`,
    createdAt: r.created_at,
    read: r.read_at !== null,
  }));
}

/** Unread count for the nav badge, plus the caller's id for the live listener. */
export const getUnread = cache(async () => {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return null;
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  return { userId, count: count ?? 0 };
});
