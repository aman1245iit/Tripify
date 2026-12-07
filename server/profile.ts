import { io } from "next/cache";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  email: string | null;
  displayName: string;
  theme: "light" | "dark";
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
    .select("display_name, theme")
    .eq("id", claims.sub)
    .single();
  if (error) throw new Error("Could not load profile"); // caught by error.tsx; no DB details leak

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    displayName: data.display_name,
    theme: data.theme === "dark" ? "dark" : "light",
  };
});
