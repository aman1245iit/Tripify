import Link from "next/link";
import type { ReactNode } from "react";
import { ActiveMarker } from "./active-marker";
import { NAV_ITEMS } from "./nav-items";

/** Mobile bottom navigation (below md). */
export function BottomNav({ badge }: { badge?: ReactNode }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden print:hidden"
    >
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => (
          <li key={href}>
            <Link
              href={href}
              className="group relative flex min-h-14 flex-col items-center justify-center gap-1 text-xs text-text-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent has-data-active:font-semibold has-data-active:text-primary dark:has-data-active:text-text"
            >
              <ActiveMarker
                href={href}
                exact={exact}
                className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-accent"
              />
              <Icon
                className="size-5 group-has-data-active:text-accent"
                aria-hidden="true"
              />
              {label}
              {href === "/notifications" && (
                <span className="absolute top-1.5 left-1/2 ml-2">{badge}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
