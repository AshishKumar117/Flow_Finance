import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { badRequest, requireUserId, unauthorized } from "@/lib/api";
import { convertAmount, type Rate } from "@/lib/money";
import { ReportDocument } from "@/lib/report-pdf";

const bodySchema = z.object({
  dateFrom: z.string().min(1),
  dateTo: z.string().min(1),
  accountIds: z.array(z.string()).optional(),
  categoryIds: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return badRequest("Invalid request parameters");
  const d = parsed.data;

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return unauthorized();

  const rates: Rate[] = await db.exchangeRate.findMany({ where: { userId } });
  const dateFrom = new Date(`${d.dateFrom}T00:00:00.000Z`);
  const dateTo = new Date(`${d.dateTo}T23:59:59.999Z`);

  const txs = await db.transaction.findMany({
    where: {
      userId,
      date: { gte: dateFrom, lte: dateTo },
      ...(d.accountIds?.length ? { accountId: { in: d.accountIds } } : {}),
      ...(d.categoryIds?.length ? { categoryId: { in: d.categoryIds } } : {}),
    },
    include: { category: true },
    orderBy: { date: "asc" },
  });

  let totalIncome = 0;
  let totalExpense = 0;
  const catMap = new Map<string, { name: string; colorHex: string | null; amount: number }>();

  for (const t of txs) {
    const v = convertAmount(t.amount, t.currency, user.currency, rates);
    if (t.type === "INCOME") totalIncome += v;
    if (t.type === "EXPENSE") {
      totalExpense += v;
      if (t.categoryId && t.category) {
        const entry = catMap.get(t.categoryId) ?? {
          name: t.category.name,
          colorHex: t.category.colorHex,
          amount: 0,
        };
        entry.amount += v;
        catMap.set(t.categoryId, entry);
      }
    }
  }

  const categoryRows = [...catMap.values()]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 12);

  const budgets = await db.budget.findMany({ where: { userId }, include: { category: true } });
  const budgetRows = budgets
    .map((b) => {
      let spent = 0;
      for (const t of txs) {
        if (t.categoryId === b.categoryId) spent += convertAmount(t.amount, t.currency, user.currency, rates);
      }
      return {
        categoryName: b.category?.name ?? "Budget",
        amount: b.amount,
        spent,
        percentage: b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0,
      };
    })
    .sort((a, b) => b.percentage - a.percentage);

  const pdf = await renderToBuffer(
    ReportDocument({
      data: {
        appName: "FlowFinance",
        userName: user.name,
        baseCurrency: user.currency,
        dateFrom: d.dateFrom,
        dateTo: d.dateTo,
        generatedAt: new Date().toLocaleString(),
        totalIncome,
        totalExpense,
        net: totalIncome - totalExpense,
        categoryRows,
        budgetRows,
      },
    })
  );

  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="flowfinance-report-${d.dateFrom}-to-${d.dateTo}.pdf"`,
    },
  });
}
