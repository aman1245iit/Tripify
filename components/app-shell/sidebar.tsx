"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { setPref } from "@/lib/html-prefs";
import { usePref } from "@/lib/use-pref";
import { NAV_ITEMS, isActive } from "./nav-items";

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Desktop sidebar (md and up). Collapsed state comes from <html data-sidebar> via CSS. */
export function Sidebar() {
  const pathname = usePathname();
  const collapsed = usePref("sidebar") === "collapsed";

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface transition-[width] md:flex collapsed:w-[4.5rem]">
      <div className="flex h-16 items-center px-5 collapsed:justify-center collapsed:px-0">
        <span className="text-xl font-bold text-primary dark:text-text">
          T<span className="collapsed:hidden">rip</span>
          <span className="text-accent collapsed:hidden">ify</span>
        </span>
      </div>

      <nav aria-label="Main" className="flex-1 px-3">
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  title={label}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm collapsed:justify-center collapsed:px-0 ${focus} ${
                    active
                      ? "bg-background font-semibold text-primary dark:text-text"
                      : "text-text-secondary hover:bg-background hover:text-text"
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-accent"
                    />
                  )}
                  <Icon
                    className={`size-5 shrink-0 ${active ? "text-accent" : ""}`}
                    aria-hidden="true"
                  />
                  <span className="collapsed:sr-only">{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={() =>
            setPref("sidebar", collapsed ? "expanded" : "collapsed")
          }
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-text-secondary hover:bg-background hover:text-text collapsed:justify-center collapsed:px-0 ${focus}`}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-5 shrink-0" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-5 shrink-0" aria-hidden="true" />
          )}
          <span className="collapsed:sr-only">
            {collapsed ? "Expand sidebar" : "Collapse sidebar"}
          </span>
        </button>
      </div>
    </aside>
  );
}
