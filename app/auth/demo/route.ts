import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const INVITE_PATH = /^\/join\/[A-Za-z0-9_-]{16,64}$/;
const FAILED = "/login?error=demo";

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

  const invite = await invitePath(request);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims && !data.claims.is_anonymous) return go(invite ?? "/"); // a full account: keep it

  // Already a guest: reuse the session; otherwise start one.
  const newGuest = data?.claims ? null : await signInGuest(supabase);
  if (newGuest === false)
    return go(invite ? `${FAILED}&next=${encodeURIComponent(invite)}` : FAILED);

  const target = invite ?? (await demoTripPath(supabase));
  if (!target) return go(FAILED);
  if (newGuest) await nameGuest(supabase, newGuest);
  return go(target);
}

/** The invite to return to, if the form sent a valid one; anything else is ignored. */
async function invitePath(request: NextRequest): Promise<string | null> {
  const form = await request.formData().catch(() => null);
  const next = safeNext(form?.get("next")?.toString(), "");
  return INVITE_PATH.test(next) ? next : null;
}

/** Starts a guest session: the new user's ID, or false if sign-in failed. */
async function signInGuest(supabase: Supabase): Promise<string | false> {
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    console.error("guest sign-in failed", { status: error?.status });
    return false;
  }
  return data.user.id;
}

/** The guest's demo trip (created on first visit), or null if it could not be made. */
async function demoTripPath(supabase: Supabase): Promise<string | null> {
  const { data: tripId, error } = await supabase.rpc("create_demo_trip");
  if (error || typeof tripId !== "string") {
    console.error("demo trip failed", { code: error?.code });
    return null;
  }
  return `/trips/${tripId}`;
}

/** A short, distinct name so two guests in one trip can tell each other apart. */
async function nameGuest(supabase: Supabase, userId: string): Promise<void> {
  const { error } = await supabase
    .from("users")
    .update({ display_name: `Guest ${userId.slice(0, 4).toUpperCase()}` })
    .eq("id", userId);
  if (error) console.error("guest name failed", { code: error.code });
}
