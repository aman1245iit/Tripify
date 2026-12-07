import {
  ChartPie,
  LayoutGrid,
  Receipt,
  Route,
  Scale,
  Settings,
  Users,
} from "lucide-react";
import Link from "next/link";
import { ActiveMarker } from "@/components/app-shell/active-marker";
import { focusRing } from "@/components/ui/styles";

// Trip navigation, docs/UX_FLOWS.md §2.
const TABS = [
  { path: "", label: "Overview", icon: LayoutGrid },
  { path: "/itinerary", label: "Itinerary", icon: Route },
  { path: "/expenses", label: "Expenses", icon: Receipt },
  { path: "/balances", label: "Balances", icon: Scale },
  { path: "/analytics", label: "Analytics", icon: ChartPie },
  { path: "/members", label: "Members", icon: Users },
  { path: "/settings", label: "Settings", icon: Settings },
] as const;

/** Wraps onto two rows on small screens instead of scrolling sideways (DESIGN_SYSTEM §6). */
export function TripNav({ tripId }: { tripId: string }) {
  const base = `/trips/${tripId}`;
  return (
    <nav aria-label="Trip" className="print:hidden">
      <ul className="grid grid-cols-4 gap-1 border-b border-border pb-2 sm:flex sm:flex-wrap">
        {TABS.map(({ path, label, icon: Icon }) => (
          <li key={label}>
            <Link
              href={base + path}
              className={`group flex flex-col items-center gap-1 rounded-md px-2 py-2 text-xs text-text-secondary hover:bg-surface hover:text-text sm:flex-row sm:px-3 sm:text-sm has-data-active:bg-surface has-data-active:font-semibold has-data-active:text-primary has-data-active:shadow-sm dark:has-data-active:text-text ${focusRing}`}
            >
              <ActiveMarker
                href={base + path}
                exact={path === ""}
                className="hidden"
              />
              <Icon
                className="size-4 group-has-data-active:text-accent"
                aria-hidden="true"
              />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
