import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : null;
const supabaseSrc = supabase
  ? `${supabase.origin} ${supabase.protocol === "https:" ? "wss:" : "ws:"}//${supabase.host}`
  : "";

// shortcut: 'unsafe-inline' scripts (Next.js inline scripts + prefs script); move to nonces if pages go fully dynamic.
// Google Identity Services: sign-in button, popup and FedCM on the login/signup pages.
const gsi = "https://accounts.google.com/gsi/";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${gsi}client`,
  `style-src 'self' 'unsafe-inline' ${gsi}style`,
  `img-src 'self' blob: data: https://api.mapbox.com ${supabase?.origin ?? ""}`,
  "font-src 'self'",
  `connect-src 'self' ${supabaseSrc} https://api.mapbox.com https://*.tiles.mapbox.com https://events.mapbox.com ${gsi}`,
  `frame-src ${gsi}`,
  "worker-src 'self' blob:",
  "child-src blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  // No page uses these browser features (receipt photos use a file input, not the camera API).
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  // Isolates our window from other sites; still lets Google's sign-in popup report back.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  // Playwright's server builds into its own folder, so it can run next to `next dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
