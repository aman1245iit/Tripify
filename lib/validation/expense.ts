import { z } from "zod";
import { RATE_PATTERN } from "../finance/money";

const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));

// PRD §8 approved categories (labels for display).
export const EXPENSE_CATEGORIES = {
  stay: "Stay",
  food: "Food",
  transport: "Transport",
  activities: "Activities",
  shopping: "Shopping",
  other: "Other",
} as const;
export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;

// Amounts travel as decimal strings ("1250.50") and become minor units in lib/expense-payload.
const amount = z
  .string()
  .trim()
  .regex(/^\d{1,13}(\.\d{1,4})?$/, "Enter an amount like 1250.50.");

/** What the browser sends for an expense. Splits are recomputed on the server from this. */
export const expenseInputSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title.")
    .max(120, "Title must be at most 120 characters."),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be at most 1000 characters.")
    .default(""),
  category: z.enum(Object.keys(EXPENSE_CATEGORIES) as [ExpenseCategory], {
    error: "Choose a category.",
  }),
  occurred_at: z.iso.datetime({
    offset: true,
    error: "Enter a valid date and time.",
  }),
  payer_id: z.uuid({ error: "Choose who paid." }),
  amount,
  currency: z
    .string()
    .refine((c) => CURRENCIES.has(c), "Choose a valid currency."),
  fx_rate: z
    .string()
    .trim()
    .regex(RATE_PATTERN, "Enter the rate as a number, like 83.12.")
    .nullable()
    .default(null),
  split_method: z.enum(["equal", "exact"]),
  status: z.enum(["planned", "actual"]),
  participants: z
    .array(
      z.strictObject({
        user_id: z.uuid(),
        amount: amount.optional(), // exact split only
      }),
    )
    .min(1, "Choose at least one person to split with.")
    .max(200),
});
export type ExpenseInput = z.infer<typeof expenseInputSchema>;

export const createExpenseSchema = expenseInputSchema.extend({
  request_id: z.uuid(),
});
export const updateExpenseSchema = expenseInputSchema.extend({
  version: z.int().positive(),
});
export const versionSchema = z.strictObject({ version: z.int().positive() });
