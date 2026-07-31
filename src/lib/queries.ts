import { db } from "@/lib/db";
import { convertAmount, type Rate } from "@/lib/money";
import { startOfMonth, subMonths, startOfWeek, startOfYear, addDays, format } from "date-fns";

export async function getUserRates(userId: string): Promise<Rate[]> {
  return db.exchangeRate.findMany({ where: { userId } });
}

export interface AccountBalance {
  id: string;
  name: string;
  type: string;
  currency: string;
  isArchived: boolean;
  balance: number;
  inBase: number;
}

export async function getAccountBalances(
  userId: string,
  baseCurrency: string,
  rates: Rate[]
): Promise<{ rows: AccountBalance[]; totalBase: number }> {
  const accounts = await db.account.findMany({
    where: { userId, isArchived: false },
    orderBy: { createdAt: "asc" },
  });
  const sums = await db.transaction.groupBy({
    by: ["accountId"],
    where: { userId },
    _sum: { amount: true },
  });
  const map = new Map(sums.map((s) => [s.accountId, s._sum.amount ?? 0]));

  let totalBase = 0;
  const rows = accounts.map((a) => {
    const balance = a.openingBalance + (map.get(a.id) ?? 0);
    const inBase = convertAmount(balance, a.currency, baseCurrency, rates);
    totalBase += inBase;
    return { id: a.id, name: a.name, type: a.type, currency: a.currency, isArchived: a.isArchived, balance, inBase };
  });
  return { rows, totalBase };
}

export async function getMonthlySummary(userId: string, baseCurrency: string, rates: Rate[]) {
  const monthStart = startOfMonth(new Date());
  const txs = await db.transaction.findMany({
    where: { userId, date: { gte: monthStart } },
    select: { type: true, amount: true, currency: true },
  });
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    const v = convertAmount(t.amount, t.currency, baseCurrency, rates);
    if (t.type === "INCOME") income += v;
    else if (t.type === "EXPENSE") expense += v;
  }
  return { income, expense, net: income - expense };
}

export async function getCategoryBreakdown(
  userId: string,
  baseCurrency: string,
  rates: Rate[],
  from?: Date,
  to?: Date
) {
  const txs = await db.transaction.findMany({
    where: {
      userId,
      type: "EXPENSE",
      date: { gte: from ?? startOfMonth(new Date()), lte: to ?? new Date() },
    },
    include: { category: { select: { id: true, name: true, colorHex: true } } },
  });
  const map = new Map<string, { name: string; colorHex: string | null; amount: number }>();
  for (const t of txs) {
    if (!t.category) continue;
    const v = convertAmount(t.amount, t.currency, baseCurrency, rates);
    const e = map.get(t.categoryId!) ?? { name: t.category.name, colorHex: t.category.colorHex, amount: 0 };
    e.amount += v;
    map.set(t.categoryId!, e);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount);
}

export async function getTrend(userId: string, baseCurrency: string, rates: Rate[], months = 6) {
  const now = new Date();
  const from = startOfMonth(subMonths(now, months - 1));
  const txs = await db.transaction.findMany({
    where: { userId, date: { gte: from } },
    select: { type: true, amount: true, currency: true, date: true },
  });

  const buckets: { key: string; income: number; expense: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const m = subMonths(now, i);
    buckets.push({ key: `${m.getFullYear()}-${m.getMonth()}`, income: 0, expense: 0 });
  }
  const idx = new Map(buckets.map((b, i) => [b.key, i]));
  for (const t of txs) {
    const d = new Date(t.date);
    const i = idx.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (i === undefined) continue;
    const v = convertAmount(t.amount, t.currency, baseCurrency, rates);
    if (t.type === "INCOME") buckets[i].income += v;
    else if (t.type === "EXPENSE") buckets[i].expense += v;
  }
  return buckets.map((b) => ({
    ...b,
    label: format(new Date(Number(b.key.split("-")[0]), Number(b.key.split("-")[1])), "MMM"),
  }));
}

function periodStart(period: string, now: Date): Date {
  if (period === "WEEKLY") return startOfWeek(now, { weekStartsOn: 1 });
  if (period === "YEARLY") return startOfYear(now);
  return startOfMonth(now);
}

export async function getBudgetsWithSpent(userId: string, baseCurrency: string, rates: Rate[]) {
  const budgets = await db.budget.findMany({
    where: { userId },
    include: { category: true },
    orderBy: { createdAt: "asc" },
  });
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

  return budgets.map((b) => {
    const effectiveStart = b.startDate > periodStart(b.period, now) ? b.startDate : periodStart(b.period, now);
    let spent = 0;
    for (const t of txs) {
      if (t.categoryId === b.categoryId && t.date >= effectiveStart) {
        spent += convertAmount(t.amount, t.currency, baseCurrency, rates);
      }
    }
    const percentage = b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0;
    return {
      id: b.id,
      categoryId: b.categoryId,
      categoryName: b.category?.name ?? "Budget",
      colorHex: b.category?.colorHex,
      amount: b.amount,
      spent,
      percentage,
      period: b.period,
      status: spent >= b.amount ? "over" : spent >= b.amount * 0.8 ? "warning" : "on-track",
    };
  });
}

export async function getUpcomingRecurring(userId: string, days = 14) {
  const now = new Date();
  const until = addDays(now, days);
  return db.recurringTransaction.findMany({
    where: { userId, isActive: true, nextRunDate: { gte: now, lte: until } },
    include: { category: { select: { name: true, colorHex: true } } },
    orderBy: { nextRunDate: "asc" },
    take: 8,
  });
}
