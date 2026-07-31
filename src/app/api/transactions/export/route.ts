import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUserId, unauthorized } from "@/lib/api";
import { buildCsv } from "@/lib/csv";
import { TRANSACTION_TYPES } from "@/lib/constants";

/** Export the current filtered transaction view as a CSV file. */
export async function GET(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const sp = req.nextUrl.searchParams;
  const where: Prisma.TransactionWhereInput = { userId };

  const type = sp.get("type");
  if (type && (TRANSACTION_TYPES as readonly string[]).includes(type)) where.type = type;
  const accountId = sp.get("accountId");
  if (accountId) where.accountId = accountId;
  const categoryId = sp.get("categoryId");
  if (categoryId) where.categoryId = categoryId;
  const dateFrom = sp.get("dateFrom");
  const dateTo = sp.get("dateTo");
  if (dateFrom || dateTo) {
    where.date = {};
    if (dateFrom) where.date.gte = new Date(`${dateFrom}T00:00:00.000Z`);
    if (dateTo) where.date.lte = new Date(`${dateTo}T23:59:59.999Z`);
  }
  const search = sp.get("search")?.trim();
  if (search) where.note = { contains: search, mode: "insensitive" } as Prisma.TransactionWhereInput["note"];

  const rows = await db.transaction.findMany({
    where,
    include: { account: { select: { name: true } }, category: { select: { name: true } } },
    orderBy: { date: "desc" },
  });

  const csv = buildCsv(
    ["Date", "Type", "Amount", "Currency", "Category", "Account", "Note"],
    rows.map((t) => [
      new Date(t.date).toISOString().slice(0, 10),
      t.type,
      (t.amount / 100).toFixed(2),
      t.currency,
      t.category?.name ?? "",
      t.account.name,
      t.note ?? "",
    ])
  );

  const filename = `flowfinance-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
