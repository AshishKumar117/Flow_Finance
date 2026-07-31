import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import {
  getAccountBalances,
  getMonthlySummary,
  getCategoryBreakdown,
  getTrend,
  getBudgetsWithSpent,
  getUpcomingRecurring,
  getUserRates,
} from "@/lib/queries";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, currency: true },
  });
  if (!user) redirect("/login");

  const rates = await getUserRates(user.id);
  const [accounts, summary, breakdown, trend, budgets, upcoming, recent] = await Promise.all([
    getAccountBalances(user.id, user.currency, rates),
    getMonthlySummary(user.id, user.currency, rates),
    getCategoryBreakdown(user.id, user.currency, rates),
    getTrend(user.id, user.currency, rates, 6),
    getBudgetsWithSpent(user.id, user.currency, rates),
    getUpcomingRecurring(user.id),
    db.transaction.findMany({
      where: { userId: user.id },
      include: {
        account: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, colorHex: true } },
      },
      orderBy: { date: "desc" },
      take: 6,
    }),
  ]);

  return (
    <DashboardView
      user={{ name: user.name, currency: user.currency }}
      accounts={accounts}
      summary={summary}
      breakdown={breakdown}
      trend={trend}
      budgets={budgets}
      upcoming={upcoming}
      recent={recent.map((t) => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        currency: t.currency,
        date: t.date.toISOString(),
        note: t.note,
        accountName: t.account.name,
        categoryName: t.category?.name ?? null,
        categoryColor: t.category?.colorHex ?? null,
      }))}
    />
  );
}
