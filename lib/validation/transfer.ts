import { z } from "zod";

/** A user-reported payment between two trip members, amount in the trip's base currency. */
export const transferSchema = z
  .strictObject({
    request_id: z.uuid(),
    from_user: z.uuid(),
    to_user: z.uuid(),
    amount: z
      .string()
      .trim()
      .regex(/^\d{1,13}(\.\d{1,4})?$/, "Enter an amount like 500.00."),
  })
  .refine((t) => t.from_user !== t.to_user, {
    message: "Choose two different people.",
    path: ["to_user"],
  });
