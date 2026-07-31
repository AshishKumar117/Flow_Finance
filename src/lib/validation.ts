import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const transactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  accountId: z.string().min(1, "Select an account"),
  categoryId: z.string().optional().nullable(),
  amount: z.string().refine((v) => /^-?\d+([.,]\d{1,4})?$/.test(v.trim()), {
    message: "Enter a valid amount",
  }),
  currency: z.string().min(1, "Select a currency"),
  date: z.string().min(1, "Select a date"),
  note: z.string().max(200, "Note is too long").optional().nullable(),
});
export type TransactionInput = z.infer<typeof transactionSchema>;

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  type: z.enum(["BANK", "CASH", "CARD", "WALLET", "INVESTMENT"]),
  currency: z.string().min(1, "Select a currency"),
  openingBalance: z.string().refine((v) => /^-?\d+([.,]\d{1,4})?$/.test(v.trim()), {
    message: "Enter a valid amount",
  }),
});
export type AccountInput = z.infer<typeof accountSchema>;

export const budgetSchema = z.object({
  categoryId: z.string().min(1, "Select a category"),
  amount: z.string().refine((v) => /^\d+([.,]\d{1,4})?$/.test(v.trim()), {
    message: "Enter a valid amount",
  }),
  period: z.enum(["MONTHLY", "WEEKLY", "YEARLY"]),
});
export type BudgetInput = z.infer<typeof budgetSchema>;

export const recurringSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  type: z.enum(["INCOME", "EXPENSE"]),
  accountId: z.string().min(1, "Select an account"),
  categoryId: z.string().optional().nullable(),
  amount: z.string().refine((v) => /^\d+([.,]\d{1,4})?$/.test(v.trim()), {
    message: "Enter a valid amount",
  }),
  frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]),
  interval: z.coerce.number().int().min(1).max(365),
  startDate: z.string().min(1, "Select a start date"),
  reviewBeforePosting: z.boolean().optional(),
  note: z.string().max(200).optional().nullable(),
});
export type RecurringInput = z.infer<typeof recurringSchema>;

export const goalSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  targetAmount: z.string().refine((v) => /^\d+([.,]\d{1,4})?$/.test(v.trim()), {
    message: "Enter a valid amount",
  }),
  targetDate: z.string().optional().nullable(),
  icon: z.string().optional(),
});
export type GoalInput = z.infer<typeof goalSchema>;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(40),
  type: z.enum(["INCOME", "EXPENSE"]),
  icon: z.string().optional(),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid color").optional(),
});
export type CategoryInput = z.infer<typeof categorySchema>;

export const profileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  email: z.string().email("Enter a valid email"),
  currency: z.string().min(1, "Select a currency"),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const rateSchema = z.object({
  targetCurrency: z.string().min(1),
  rate: z.string().refine((v) => /^\d+(\.\d{1,6})?$/.test(v.trim()), {
    message: "Enter a valid rate",
  }),
});
export type RateInput = z.infer<typeof rateSchema>;

export const contributionSchema = z.object({
  amount: z.string().refine((v) => /^\d+([.,]\d{1,4})?$/.test(v.trim()), {
    message: "Enter a valid amount",
  }),
  date: z.string().min(1, "Select a date"),
  note: z.string().max(200).optional().nullable(),
});
export type ContributionInput = z.infer<typeof contributionSchema>;
