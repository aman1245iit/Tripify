import { LiveNotifications } from "@/components/live/live-notifications";
import { getUnread } from "@/server/notifications";

/** Unread count next to "Notifications" in the main navigation. */
export async function UnreadBadge({ className = "" }: { className?: string }) {
  const unread = await getUnread();
  if (!unread?.count) return null;
  return (
    <span
      className={`min-w-5 rounded-full bg-primary px-1.5 text-center text-xs leading-5 font-semibold text-white tabular-nums dark:bg-accent dark:text-background ${className}`}
    >
      {unread.count > 99 ? "99+" : unread.count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

/** Mounted once per page: listens for new notifications for the signed-in user. */
export async function NotificationsListener() {
  const unread = await getUnread();
  if (!unread) return null;
  return <LiveNotifications userId={unread.userId} />;
}
