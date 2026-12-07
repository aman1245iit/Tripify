import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import {
  MarkAllRead,
  NotificationLink,
} from "@/components/notifications/notification-actions";
import { focusRing } from "@/components/ui/styles";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { listNotifications } from "@/server/notifications";

export const metadata: Metadata = { title: "Notifications · Tripify" };

export default async function NotificationsPage() {
  const items = await listNotifications();
  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {unread ? `${unread} unread` : "You're all caught up."}
          </p>
        </div>
        {unread > 0 && <MarkAllRead />}
      </div>
      {items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet">
          You&apos;ll see expense, payment and member updates from your trips
          here.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {items.map((n) => (
            <li key={n.id}>
              <NotificationLink
                id={n.id}
                href={n.href}
                read={n.read}
                className={`flex gap-3 px-4 py-3 hover:bg-background ${focusRing}`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? "" : "bg-accent"}`}
                />
                <span className="min-w-0">
                  <span
                    className={`block text-sm text-text ${n.read ? "" : "font-semibold"}`}
                  >
                    {!n.read && <span className="sr-only">Unread: </span>}
                    {n.text}
                  </span>
                  <span className="mt-0.5 block text-xs text-text-secondary">
                    {n.tripName} · <LocalDateTime iso={n.createdAt} />
                  </span>
                </span>
              </NotificationLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
