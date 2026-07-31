import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { parseAmountToCents } from "@/lib/money";
import { DEFAULT_CATEGORIES } from "@/lib/constants";

const rowSchema = z.object({
  date: z.string().min(1),
  amount: z.string().min(1),
  note: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  accountId: z.string().min(1),
  type: z.enum(["INCOME", "EXPENSE"]),
});

/**
 * Bulk-import validated CSV rows. The client maps CSV columns and does a
 * preview; this endpoint commits the parsed rows. Unrecognized categories are
 * created as user-specific categories.
 */
export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const raw = Array.isArray(body?.rows) ? body.rows : [];
  if (raw.length === 0) return badRequest("No rows to import");
  if (raw.length > 1000) return badRequest("Maximum 1000 rows per import");

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return unauthorized();

  const accounts = await db.account.findMany({ where: { userId, isArchived: false } });
  const accountIds = new Set(accounts.map((a) => a.id));

  // Existing categories (system + user's) keyed by lowercased name.
  const cats = await db.category.findMany({ where: { OR: [{ userId }, { userId: null }] } });
  const catByName = new Map<string, { id: string; type: string }>();
  for (const c of cats) catByName.set(c.name.toLowerCase(), { id: c.id, type: c.type });

  const defaultExpenseColor = "#8b8b8b";
  const created: { date: Date; accountId: string; type: "INCOME" | "EXPENSE"; amount: number; currency: string; note: string | null; categoryId: string | null }[] = [];
  const errors: { row: number; error: string }[] = [];

  for (let i = 0; i < raw.length; i++) {
    const parsed = rowSchema.safeParse(raw[i]);
    if (!parsed.success) {
      errors.push({ row: i + 2, error: "Missing or invalid fields" });
      continue;
    }
    const r = parsed.data;

    if (!accountIds.has(r.accountId)) {
      errors.push({ row: i + 2, error: "Unknown account" });
      continue;
    }

    let date: Date;
    try {
      date = new Date(r.date);
      if (isNaN(date.getTime())) throw new Error();
    } catch {
      errors.push({ row: i + 2, error: "Invalid date" });
      continue;
    }

    let amount: number;
    try {
      amount = parseAmountToCents(r.amount);
    } catch {
      errors.push({ row: i + 2, error: "Invalid amount" });
      continue;
    }

    const account = accounts.find((a) => a.id === r.accountId)!;

    let categoryId: string | null = null;
    if (r.category) {
      const key = r.category.trim().toLowerCase();
      const match = catByName.get(key);
      if (match) {
        categoryId = match.id;
      } else {
        const name = r.category.trim();
        const defaultCat = DEFAULT_CATEGORIES.find((c) => c.name.toLowerCase() === key);
        const newCat = await db.category.create({
          data: {
            userId,
            name,
            type: r.type,
            icon: defaultCat?.icon ?? "tag",
            colorHex: defaultCat?.colorHex ?? defaultExpenseColor,
          },
        });
        catByName.set(key, { id: newCat.id, type: newCat.type });
        categoryId = newCat.id;
      }
    }

    created.push({
      date,
      accountId: r.accountId,
      type: r.type,
      amount,
      currency: account.currency,
      note: r.note?.trim() || null,
      categoryId,
    });
  }

  if (created.length > 0) {
    await db.transaction.createMany({ data: created.map((c) => ({ ...c, userId })) });
  }

  return ok({
    imported: created.length,
    failed: errors.length,
    errors: errors.slice(0, 25),
  });
}
