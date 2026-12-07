import { z } from "zod";

// Advisory travel ideas (UX_FLOWS §14). Untrusted model output: validated, shown as plain text, never stored.
export const suggestionsSchema = z.object({
  suggestions: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(100),
        detail: z.string().trim().min(1).max(400),
        near: z.string().trim().max(120).optional().catch(undefined),
      }),
    )
    .max(6)
    .catch([]),
});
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
  },
  required: ["suggestions"],
};
