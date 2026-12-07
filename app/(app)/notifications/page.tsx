import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Notifications · Tripify" };

// shortcut: static empty state; real notifications arrive in Phase 9 with the notifications table.
export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text sm:text-3xl">
        Notifications
      </h1>
      <EmptyState icon={Bell} title="No notifications yet">
        You&apos;ll see trip updates and expense changes here.
      </EmptyState>
    </div>
  );
}
