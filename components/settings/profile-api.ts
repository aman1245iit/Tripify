import { apiCall } from "@/lib/api-client";
import type { ProfilePatch } from "@/lib/validation/profile";

/** PATCH the profile; resolves to an error message to show, or null on success. */
export async function saveProfile(patch: ProfilePatch): Promise<string | null> {
  const r = await apiCall("/api/v1/profile", "PATCH", patch);
  return r.ok ? null : r.message;
}
