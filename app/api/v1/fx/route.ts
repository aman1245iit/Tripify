import { z } from "zod";
import { apiError, invalid, signedInClient } from "@/lib/api";
import { referenceRate } from "@/server/fx";

const query = z.object({
  from: z.string().regex(/^[A-Z]{3}$/),
  to: z.string().regex(/^[A-Z]{3}$/),
  date: z.iso.date(),
});

/** GET ?from=USD&to=INR&date=2026-01-02 -> { rate, date } (signed-in users only, so it isn't an open proxy). */
export async function GET(request: Request) {
  const supabase = await signedInClient();
  if (supabase instanceof Response) return supabase;
  const p = query.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!p.success || p.data.from === p.data.to)
    return invalid("Invalid currency or date.");
  // Future dates have no rate; use the latest one instead.
  const today = new Date().toISOString().slice(0, 10);
  const date = p.data.date > today ? today : p.data.date;
  try {
    const r = await referenceRate(p.data.from, p.data.to, date);
    if (!r)
      return apiError(
        404,
        "rate_unavailable",
        `No reference rate for ${p.data.from}. Type the rate you paid.`,
      );
    return Response.json(r, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return apiError(
      503,
      "rate_provider_down",
      "Couldn't fetch a reference rate right now. Type the rate you paid.",
    );
  }
}
