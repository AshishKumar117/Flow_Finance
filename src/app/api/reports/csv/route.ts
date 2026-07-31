import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { badRequest, requireUserId, unauthorized } from "@/lib/api";
import { buildCsv } from "@/lib/csv";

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

  const txs = await db.transaction.findMany({
    where: {
      userId,
      date: {
        gte: new Date(`${d.dateFrom}T00:00:00.000Z`),
        lte: new Date(`${d.dateTo}T23:59:59.999Z`),
      },
      ...(d.accountIds?.length ? { accountId: { in: d.accountIds } } : {}),
      ...(d.categoryIds?.length ? { categoryId: { in: d.categoryIds } } : {}),
    },
    include: { account: { select: { name: true } }, category: { select: { name: true } } },
    orderBy: { date: "asc" },
  });

  const csv = buildCsv(
    ["Date", "Type", "Amount", "Currency", "Category", "Account", "Note"],
    txs.map((t) => [
      new Date(t.date).toISOString().slice(0, 10),
      t.type,
      (t.amount / 100).toFixed(2),
      t.currency,
      t.category?.name ?? "",
      t.account.name,
      t.note ?? "",
    ])
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="flowfinance-transactions-${d.dateFrom}-to-${d.dateTo}.csv"`,
    },
  });
}
