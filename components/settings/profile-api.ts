import type { ProfilePatch } from "@/lib/validation/profile";

/** PATCH the profile; resolves to an error message to show, or null on success. */
export async function saveProfile(patch: ProfilePatch): Promise<string | null> {
  try {
    const res = await fetch("/api/v1/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) return null;
    const body = (await res.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    return (
      body?.error?.message ?? "Couldn't save your changes. Please try again."
    );
  } catch {
    return "You seem to be offline. Check your connection and try again.";
  }
}
