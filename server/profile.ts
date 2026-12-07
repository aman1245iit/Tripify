import { io } from "next/cache";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { PERIODS, WORLDS, type Period, type World } from "@/lib/themes";

export type Profile = {
  id: string;
  email: string | null;
  displayName: string;
  theme: "light" | "dark" | "auto";
  world: World;
  defaultWorld: World;
  dayCycle: "auto" | Period;
};

/** The signed-in user's profile, or null if signed out. Cached per request; RLS scopes the query. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  await io(); // getClaims reads the clock; always render per request.
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims) return null;

  const { data, error } = await supabase
    .from("users")
    // "*" (own row only, via RLS) so a database without the 2026-12-08 theme columns still loads.
    .select("*")
    .eq("id", claims.sub)
    .single();
  if (error) throw new Error("Could not load profile"); // caught by error.tsx; no DB details leak

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    displayName: data.display_name,
    theme:
      data.theme === "dark" || data.theme === "auto" ? data.theme : "light",
    world: WORLDS.find((w) => w === data.world) ?? "mountain",
    defaultWorld:
      WORLDS.find((w) => w === data.default_world) ??
      WORLDS.find((w) => w === data.world) ??
      "mountain",
    dayCycle: PERIODS.find((p) => p === data.day_cycle) ?? "auto",
  };
});
