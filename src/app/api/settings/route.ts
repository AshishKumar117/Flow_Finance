import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { profileSchema } from "@/lib/validation";
import { CURRENCY_CODES } from "@/lib/constants";

/** Update profile (name + base currency). */
export async function PATCH(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  if (!CURRENCY_CODES.includes(d.currency)) return badRequest("Invalid currency");

  const user = await db.user.update({
    where: { id: userId },
    data: { name: d.name.trim(), currency: d.currency },
    select: { id: true, name: true, email: true, currency: true, onboarded: true },
  });

  return ok({ user });
}

/** Export all of the user's data as JSON. */
export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const [user, accounts, categories, transactions, budgets, goals, recurrings, rates] =
    await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true, currency: true, createdAt: true },
      }),
      db.account.findMany({ where: { userId } }),
      db.category.findMany({ where: { OR: [{ userId }, { userId: null }] } }),
      db.transaction.findMany({ where: { userId }, orderBy: { date: "asc" } }),
      db.budget.findMany({ where: { userId } }),
      db.savingsGoal.findMany({ where: { userId }, include: { contributions: true } }),
      db.recurringTransaction.findMany({ where: { userId } }),
      db.exchangeRate.findMany({ where: { userId } }),
    ]);

  const payload = { exportedAt: new Date().toISOString(), user, accounts, categories, transactions, budgets, goals, recurrings, rates };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="flowfinance-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}

/** Permanently delete the account and all associated data. */
export async function DELETE(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  if (body?.confirm !== "DELETE MY DATA") {
    return badRequest("Confirmation text does not match. Type DELETE MY DATA to confirm.");
  }

  await db.user.delete({ where: { id: userId } });
  return ok({ ok: true });
}
