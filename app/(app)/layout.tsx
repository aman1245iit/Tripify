import { Suspense } from "react";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { Sidebar } from "@/components/app-shell/sidebar";
import {
  NotificationsListener,
  UnreadBadge,
} from "@/components/notifications/unread-badge";
import { ThemeBackdrop } from "@/components/theme-backdrop";
import { ThemeSync } from "@/components/theme-sync";
import { getProfile } from "@/server/profile";

/**
 * Signed-in app shell: desktop sidebar, mobile bottom nav (docs/DESIGN_SYSTEM.md §6), over one
 * full-screen backdrop of the active theme and time of day (DECISIONS "Theme across the app"), under
 * a 70% scrim in the page colour (DECISIONS "App scrim"): card opacity keeps 4.5:1 on cards
 * (tests/unit/themes.test.ts); the scrim plus the halo in globals.css keep text outside cards readable.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative isolate flex min-h-dvh flex-1">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 print:hidden"
      >
        <ThemeBackdrop />
        {/* Scrim in the page colour: headings, tabs and notes outside cards stay readable on any photo. */}
        <div className="absolute inset-0 bg-background/70" />
      </div>
      <a
        href="#main"
        className="sr-only z-20 rounded-md bg-surface px-4 py-2 font-semibold text-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Sidebar badge={<Badge />} />
      <main
        id="main"
        className="min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-6 md:px-10 md:pb-10"
      >
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
      <BottomNav badge={<Badge />} />
      <Suspense fallback={null}>
        <NotificationsListener />
      </Suspense>
      <Suspense fallback={null}>
        <SavedTheme />
      </Suspense>
    </div>
  );
}

function Badge() {
  return (
    <Suspense fallback={null}>
      <UnreadBadge />
    </Suspense>
  );
}

async function SavedTheme() {
  const profile = await getProfile();
  return profile ? (
    <ThemeSync
      theme={profile.theme}
      world={profile.world}
      defaultWorld={profile.defaultWorld}
      dayCycle={profile.dayCycle}
    />
  ) : null;
}
