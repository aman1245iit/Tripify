import type { MetadataRoute } from "next";
import { INFO_PAGES } from "@/lib/public-paths";

// Vercel sets VERCEL_PROJECT_PRODUCTION_URL at build time; local builds fall back to localhost.
const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

/** Only the pages robots.txt allows; everything else needs sign-in. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/welcome", ...INFO_PAGES].map((path) => ({ url: origin + path }));
}
