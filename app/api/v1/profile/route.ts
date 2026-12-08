import {
  apiError,
  invalid,
  noContent,
  readJson,
  requireUserId,
  unauthenticated,
} from "@/lib/api";
import { createClient } from "@/lib/supabase/server";
import { parseProfilePatch } from "@/lib/validation/profile";

/** Update the signed-in user's own name and display preferences. Identity comes from the verified session, never the body. */
export async function PATCH(request: Request) {
  const supabase = await createClient();
  const userId = await requireUserId(supabase);
  if (!userId) return unauthenticated();

  const body = await readJson(request);
  if (body === undefined)
    return apiError(400, "invalid_json", "Request body must be valid JSON.");
  const parsed = parseProfilePatch(body);
  if (!parsed.ok) return invalid(parsed.message);

  // User-scoped client: RLS and column grants also restrict this to the caller's own row.
  const { error } = await supabase
    .from("users")
    .update(parsed.value)
    .eq("id", userId);
  if (error) {
    console.error("profile update failed", { code: error.code });
    return apiError(
      500,
      "internal",
      "Couldn't save your changes. Please try again.",
    );
  }
  return noContent();
}
