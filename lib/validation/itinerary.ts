import { z } from "zod";

// Segment transport modes (PRD §7). Values match the database enum travel_mode.
export const TRAVEL_MODES = {
  car: "Car/cab",
  bus: "Bus",
  train: "Train",
  flight: "Flight",
  bike: "Bike/two-wheeler",
  walk: "Walking",
} as const;
export type TravelMode = keyof typeof TRAVEL_MODES;

const time = (label: string) =>
  z.union([
    z.literal(""),
    z.iso.datetime({
      offset: true,
      error: `${label} must be a valid date and time.`,
    }),
  ]);

export const stopSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1, "Enter a place name.")
      .max(120, "Place name must be at most 120 characters."),
    arrival_at: time("Arrival").default(""),
    departure_at: time("Departure").default(""),
    notes: z
      .string()
      .trim()
      .max(1000, "Notes must be at most 1000 characters.")
      .default(""),
  })
  .refine(
    (s) =>
      !s.arrival_at ||
      !s.departure_at ||
      Date.parse(s.departure_at) >= Date.parse(s.arrival_at),
    { message: "Departure can't be before arrival.", path: ["departure_at"] },
  );

const version = z.int().min(0);
const id = z.uuid();
const position = z.int().min(0).max(1000);

/** One itinerary change. Every change carries the route version it was based on. */
export const itineraryChangeSchema = z.discriminatedUnion("op", [
  z.strictObject({
    op: z.literal("add"),
    version,
    position: position.nullable().default(null),
    stop: stopSchema,
  }),
  z.strictObject({
    op: z.literal("update"),
    version,
    stop_id: id,
    stop: stopSchema,
  }),
  z.strictObject({ op: z.literal("remove"), version, stop_id: id }),
  z.strictObject({ op: z.literal("move"), version, stop_id: id, position }),
  z.strictObject({
    op: z.literal("segment"),
    version,
    segment_id: id,
    mode: z.union([
      z.literal(""),
      z.enum(Object.keys(TRAVEL_MODES) as [TravelMode]),
    ]),
    notes: z
      .string()
      .trim()
      .max(300, "Leg notes must be at most 300 characters.")
      .default(""),
  }),
]);
export type ItineraryChange = z.input<typeof itineraryChangeSchema>;
