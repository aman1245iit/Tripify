import { Bell, LayoutDashboard, Luggage, Settings } from "lucide-react";

// Primary destinations, docs/UX_FLOWS.md §2. Dashboard matches "/" exactly.
export const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/trips", label: "My Trips", icon: Luggage, exact: false },
  { href: "/notifications", label: "Notifications", icon: Bell, exact: false },
  { href: "/settings", label: "Settings", icon: Settings, exact: false },
] as const;
