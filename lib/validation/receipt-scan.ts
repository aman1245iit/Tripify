import { z } from "zod";
import { EXPENSE_CATEGORIES } from "./expense";

// What the AI may suggest from a receipt. Everything is optional and untrusted: the person reviews
// it in the form, and the normal expense validation runs again on save (UX_FLOWS §11).
export const receiptScanSchema = z.object({
  title: z.string().trim().min(1).max(120).optional().catch(undefined),
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,12}(\.\d{1,3})?$/)
    .optional()
    .catch(undefined),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .optional()
    .catch(undefined),
  date: z.iso.date().optional().catch(undefined),
  category: z
    .enum(Object.keys(EXPENSE_CATEGORIES) as [keyof typeof EXPENSE_CATEGORIES])
    .optional()
    .catch(undefined),
});
export type ReceiptScan = z.infer<typeof receiptScanSchema>;

/** JSON schema sent to the AI (all fields optional strings). */
export const RECEIPT_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "Merchant or short description, max 60 characters",
    },
    amount: {
      type: "string",
      description:
        "Grand total paid, digits and optional decimal point only, e.g. 1250.50",
    },
    currency: { type: "string", description: "ISO 4217 code, e.g. INR, USD" },
    date: { type: "string", description: "Purchase date as YYYY-MM-DD" },
    category: { type: "string", enum: Object.keys(EXPENSE_CATEGORIES) },
  },
};
