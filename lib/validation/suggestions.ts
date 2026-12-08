import { z } from "zod";

/** Keeps the valid items (at most `max`) and drops bad ones, so one malformed item does not empty the list. */
const validItems = <T extends z.ZodType>(item: T, max: number) =>
  z
    .array(z.unknown())
    .catch([])
    .transform((xs) =>
      xs
        .flatMap((x) => {
          const r = item.safeParse(x);
          return r.success ? [r.data as z.output<T>] : [];
        })
        .slice(0, max),
    );

/**
 * What the browser may send with a request for ideas (all optional): the visitor's local date,
 * a follow-up question, and titles of ideas already shown (so they aren't repeated).
 */
export const suggestionsRequestSchema = z.strictObject({
  today: z.iso.date().optional(),
  question: z
    .string()
    .trim()
    .min(1, "Type a question.")
    .max(300, "Keep the question under 300 characters.")
    .optional(),
  previous: z.array(z.string().trim().min(1).max(100)).max(12).optional(),
  // Earlier questions in this conversation (oldest first), so follow-ups like "cheaper ones?" make sense.
  history: z.array(z.string().trim().min(1).max(300)).max(3).optional(),
});

// Advisory travel ideas (UX_FLOWS §14). Untrusted model output: validated, shown as plain text, never stored.
export const suggestionsSchema = z.object({
  suggestions: validItems(
    z.object({
      title: z.string().trim().min(1).max(100),
      detail: z.string().trim().min(1).max(400),
      near: z.string().trim().max(120).optional().catch(undefined),
    }),
    6,
  ),
  // AI route draft (DECISIONS "AI route drafts"): a preview only, saved stop by stop when the user
  // picks "Add selected stops". `estimate` is free text, never a money record.
  draft: validItems(
    z.object({
      name: z.string().trim().min(1).max(120),
      why: z.string().trim().max(200).optional().catch(undefined),
      estimate: z.string().trim().max(80).optional().catch(undefined),
    }),
    6,
  ),
});
export type DraftStop = z.infer<typeof suggestionsSchema>["draft"][number];
export type Suggestion = z.infer<
  typeof suggestionsSchema
>["suggestions"][number];

export const SUGGESTIONS_JSON_SCHEMA = {
  type: "object",
  properties: {
    suggestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Short name of the idea, max 60 characters",
          },
          detail: {
            type: "string",
            description: "One or two sentences on why and practical tips",
          },
          near: {
            type: "string",
            description: "Which stop or place it relates to",
          },
        },
        required: ["title", "detail"],
      },
    },
    draft: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description:
              "Place name specific enough to find on a map, e.g. 'Pushkar, Rajasthan'",
          },
          why: { type: "string", description: "One short sentence" },
          estimate: {
            type: "string",
            description:
              "Optional rough cost hint, e.g. 'Stay about 2,000-3,000 INR a night'",
          },
        },
        required: ["name"],
      },
    },
  },
  required: ["suggestions", "draft"],
};
