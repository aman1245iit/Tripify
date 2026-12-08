"use client";

import Script from "next/script";
import { useRef, useState } from "react";

type Gis = {
  accounts: {
    id: {
      initialize(config: {
        client_id: string;
        callback: (r: { credential: string }) => void;
        nonce: string;
        ux_mode: "popup";
        use_fedcm_for_button: boolean;
      }): void;
      renderButton(el: HTMLElement, options: Record<string, unknown>): void;
    };
  };
};

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * Google's own sign-in button (popup on this site), so users see Tripify's domain instead of
 * the Supabase one. The ID token goes to Supabase, which verifies it against the nonce.
 * Renders `fallback` (the redirect flow) when no client ID is set or Google's script fails.
 */
export function GoogleSignIn({
  clientId,
  label,
  onToken,
  fallback,
}: {
  clientId: string | undefined;
  label: "signin_with" | "signup_with" | "continue_with";
  onToken: (idToken: string, nonce: string) => void;
  fallback: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  async function render() {
    const google = (window as unknown as { google?: Gis }).google;
    if (!google || !box.current || !clientId) return setFailed(true);
    // Google gets the hash; Supabase gets the raw nonce and checks they match, so a replayed token fails.
    const nonce = crypto.randomUUID();
    google.accounts.id.initialize({
      client_id: clientId,
      callback: ({ credential }) => onToken(credential, nonce),
      nonce: await sha256Hex(nonce),
      ux_mode: "popup",
      use_fedcm_for_button: true,
    });
    google.accounts.id.renderButton(box.current, {
      type: "standard",
      theme: "filled_black",
      size: "large",
      text: label,
      shape: "rectangular",
      logo_alignment: "center",
      width: Math.min(400, box.current.clientWidth), // Google's maximum
    });
  }

  if (!clientId || failed) return <>{fallback}</>;
  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        onReady={() => void render()}
        onError={() => setFailed(true)}
      />
      {/* Fixed height stops the layout jumping while Google's iframe loads. */}
      <div ref={box} className="flex h-11 w-full justify-center" />
    </>
  );
}
