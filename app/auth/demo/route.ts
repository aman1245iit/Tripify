import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * "Try the demo" (docs/DECISIONS.md "Demo trip"): signs the visitor in as a guest
 * (Supabase anonymous sign-in) and opens their own ready-made trip.
 * POST only, from this site only, so links, prefetches and other sites cannot create guests.
 */
export async function POST(request: NextRequest) {
  const { origin } = request.nextUrl;
  const go = (path: string) =>
    NextResponse.redirect(new URL(path, origin), 303);
  if (request.headers.get("origin") !== origin)
    return new Response("Forbidden", { status: 403 });

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims && !data.claims.is_anonymous) return go("/"); // a full account: keep it

  if (!data?.claims) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      console.error("demo sign-in failed", { status: error.status });
      return go("/login?error=demo");
    }
  }

  const { data: tripId, error } = await supabase.rpc("create_demo_trip");
  if (error || typeof tripId !== "string") {
    console.error("demo trip failed", { code: error?.code });
    return go("/login?error=demo");
  }
  return go(`/trips/${tripId}`);
}
