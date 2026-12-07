export type ProfilePatch = { display_name?: string; theme?: "light" | "dark" };

type Result =
  { ok: true; value: ProfilePatch } | { ok: false; message: string };

/** Runtime validation for PATCH /api/v1/profile. Unknown fields are rejected, not ignored. */
export function parseProfilePatch(body: unknown): Result {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, message: "Expected a JSON object." };
  }
  const value: ProfilePatch = {};
  for (const [key, raw] of Object.entries(body)) {
    if (key === "display_name") {
      if (typeof raw !== "string")
        return { ok: false, message: "Name must be text." };
      const name = raw.trim().replace(/\s+/g, " ");
      if (name.length < 1 || name.length > 80) {
        return { ok: false, message: "Name must be 1–80 characters." };
      }
      value.display_name = name;
    } else if (key === "theme") {
      if (raw !== "light" && raw !== "dark")
        return { ok: false, message: "Theme must be light or dark." };
      value.theme = raw;
    } else {
      return { ok: false, message: `Unknown field: ${key.slice(0, 40)}` };
    }
  }
  if (Object.keys(value).length === 0)
    return { ok: false, message: "Nothing to update." };
  return { ok: true, value };
}
