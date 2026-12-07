import { Bell, LayoutDashboard, Luggage, Settings } from "lucide-react";

// Primary destinations, docs/UX_FLOWS.md §2.
export const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trips", label: "My Trips", icon: Luggage },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}
