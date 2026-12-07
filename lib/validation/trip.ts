import { z } from "zod";

const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const text = (label: string) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(120, `${label} must be at most 120 characters.`);
const isoDate = (label: string) =>
  z.iso.date({ error: `${label} must be a valid date.` });

export const tripSchema = z
  .strictObject({
    name: text("Trip name"),
    origin: text("Origin"),
    destination: text("Destination"),
    start_date: isoDate("Start date"),
    end_date: isoDate("End date"),
    base_currency: z
      .string()
      .refine((c) => CURRENCIES.has(c), "Choose a valid currency."),
  })
  .refine((t) => t.end_date >= t.start_date, {
    message: "End date can't be before the start date.",
    path: ["end_date"],
  });
export type TripInput = z.infer<typeof tripSchema>;

export const membershipTimesSchema = z
  .strictObject({
    joined_at: z.iso.datetime({
      offset: true,
      error: "Join time must be a valid date and time.",
    }),
    left_at: z.iso
      .datetime({
        offset: true,
        error: "Leave time must be a valid date and time.",
      })
      .nullable(),
  })
  .refine(
    (m) =>
      m.left_at === null || Date.parse(m.left_at) > Date.parse(m.joined_at),
    {
      message: "Leave time must be after join time.",
      path: ["left_at"],
    },
  );

export const uuidSchema = z.uuid();
export const inviteCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

/** First issue's message, for a single inline error. */
export const firstIssue = (e: z.ZodError) =>
  e.issues[0]?.message ?? "Invalid input.";
