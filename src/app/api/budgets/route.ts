import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { budgetSchema } from "@/lib/validation";
import { parseAmountToCents, convertAmount, type Rate } from "@/lib/money";
import { startOfMonth, startOfWeek, startOfYear } from "date-fns";

function periodStart(period: string, now: Date): Date {
  if (period === "WEEKLY") return startOfWeek(now, { weekStartsOn: 1 });
  if (period === "YEARLY") return startOfYear(now);
  return startOfMonth(now);
}

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return unauthorized();

  const budgets = await db.budget.findMany({
    where: { userId },
    include: { category: true },
    orderBy: { createdAt: "asc" },
  });

  const rates: Rate[] = await db.exchangeRate.findMany({ where: { userId } });
  const now = new Date();

  const categoryIds = budgets.map((b) => b.categoryId);
  const earliestStart = budgets.length
    ? budgets.reduce((min, b) => (b.startDate < min ? b.startDate : min), periodStart(budgets[0].period, now))
    : now;
  const txs = await db.transaction.findMany({
    where: {
      userId,
      type: "EXPENSE",
      date: { gte: earliestStart, lte: now },
      categoryId: { in: categoryIds },
    },
    select: { amount: true, currency: true, categoryId: true, date: true },
  });

  const result = budgets.map((b) => {
    const pStart = periodStart(b.period, now);
    const effectiveStart = b.startDate > pStart ? b.startDate : pStart;
    let spent = 0;
    for (const t of txs) {
      if (t.categoryId === b.categoryId && t.date >= effectiveStart) {
        spent += convertAmount(t.amount, t.currency, user.currency, rates);
      }
    }
    const percentage = b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0;
    return {
      ...b,
      spent,
      percentage,
      status: spent >= b.amount ? "over" : spent >= b.amount * 0.8 ? "warning" : "on-track",
    };
  });

  return ok({ data: result, baseCurrency: user.currency });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = budgetSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  const category = await db.category.findFirst({
    where: { OR: [{ userId }, { userId: null }], id: d.categoryId },
  });
  if (!category) return badRequest("Category not found");

  let amount: number;
  try {
    amount = parseAmountToCents(d.amount);
  } catch {
    return badRequest("Invalid amount");
  }

  const existing = await db.budget.findFirst({
    where: { userId, categoryId: d.categoryId, period: d.period },
  });
  if (existing) return badRequest("A budget already exists for this category and period");

  const budget = await db.budget.create({
    data: {
      userId,
      categoryId: d.categoryId,
      amount,
      period: d.period,
      startDate: new Date(),
    },
    include: { category: true },
  });

  return ok({ budget }, 201);
}
