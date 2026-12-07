import { z } from "zod";
import { PERIODS, WORLDS } from "@/lib/themes";

// Runtime validation for PATCH /api/v1/profile. Unknown fields are rejected, not ignored.
export const profilePatchSchema = z
  .strictObject({
    display_name: z
      .string({ error: "Name must be text." })
      .transform((s) => s.trim().replace(/\s+/g, " "))
      .pipe(
        z
          .string()
          .min(1, "Name must be 1–80 characters.")
          .max(80, "Name must be 1–80 characters."),
      ),
    theme: z.enum(["light", "dark", "auto"], {
      error: "Theme must be light, dark or auto.",
    }),
    world: z.enum(WORLDS, { error: "Unknown travel theme." }),
    default_world: z.enum(WORLDS, { error: "Unknown travel theme." }),
    day_cycle: z.enum(["auto", ...PERIODS], {
      error: "Time of day must be auto, sunrise, daylight, sunset or night.",
    }),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.");

export type ProfilePatch = z.infer<typeof profilePatchSchema>;

type Result =
  { ok: true; value: ProfilePatch } | { ok: false; message: string };

export function parseProfilePatch(body: unknown): Result {
  const r = profilePatchSchema.safeParse(body);
  return r.success
    ? { ok: true, value: r.data }
    : { ok: false, message: r.error.issues[0].message };
}
