import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/**
 * Guest access (docs/DECISIONS.md "Demo trip", "Join as guest"): signs the visitor in as a
 * guest (Supabase anonymous sign-in), then either opens their own ready-made demo trip or,
 * when the form sends an invite path as `next`, goes back to that invite to join it.
 * POST only, from this site only, so links, prefetches and other sites cannot create guests.
 */
export async function POST(request: NextRequest) {
  const { origin } = request.nextUrl;
  const go = (path: string) =>
    NextResponse.redirect(new URL(path, origin), 303);
  if (request.headers.get("origin") !== origin)
    return new Response("Forbidden", { status: 403 });

  const form = await request.formData().catch(() => null);
  const next = safeNext(form?.get("next")?.toString(), "");
  const invite = /^\/join\/[A-Za-z0-9_-]{16,64}$/.test(next) ? next : null;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims && !data.claims.is_anonymous) return go(invite ?? "/"); // a full account: keep it

  let newGuest: string | null = null;
  if (!data?.claims) {
    const { data: signIn, error } = await supabase.auth.signInAnonymously();
    if (error || !signIn.user) {
      console.error("guest sign-in failed", { status: error?.status });
      return go(
        `/login?error=demo${invite ? `&next=${encodeURIComponent(invite)}` : ""}`,
      );
    }
    newGuest = signIn.user.id;
  }

  let target = invite;
  if (!target) {
    const { data: tripId, error } = await supabase.rpc("create_demo_trip");
    if (error || typeof tripId !== "string") {
      console.error("demo trip failed", { code: error?.code });
      return go("/login?error=demo");
    }
    target = `/trips/${tripId}`;
  }

  // A short, distinct name so two guests in one trip can tell each other apart.
  if (newGuest) {
    const { error } = await supabase
      .from("users")
      .update({ display_name: `Guest ${newGuest.slice(0, 4).toUpperCase()}` })
      .eq("id", newGuest);
    if (error) console.error("guest name failed", { code: error.code });
  }
  return go(target);
}
