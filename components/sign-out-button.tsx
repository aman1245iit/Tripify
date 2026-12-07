"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    const auth = createClient().auth;
    const { error } = await auth.signOut();
    // If revoking on the server failed (e.g. network), still drop the session in this browser.
    if (error) await auth.signOut({ scope: "local" });
    // Full page load: discards client-cached pages that were rendered while signed in.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload drops pages cached while signed in
    window.location.assign("/login");
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      className="rounded-md border border-border px-4 py-2 font-semibold text-text hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
