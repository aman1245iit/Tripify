"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { buttonSecondary, errorText } from "@/components/ui/styles";
import { apiCall } from "@/lib/api-client";

const markRead = (ids: string[] | null) =>
  apiCall("/api/v1/notifications/read", "POST", { ids });

/** Opening a notification marks it read. */
export function NotificationLink({
  id,
  href,
  read,
  children,
  className,
}: {
  id: string;
  href: string;
  read: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() => !read && void markRead([id])}
    >
      {children}
    </Link>
  );
}

export function MarkAllRead() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-1">
      <button
        type="button"
        className={buttonSecondary}
        disabled={pending}
        aria-busy={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          const r = await markRead(null);
          setPending(false);
          if (!r.ok) return setError(r.message);
          router.refresh();
        }}
      >
        Mark all as read
      </button>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
    </div>
  );
}
