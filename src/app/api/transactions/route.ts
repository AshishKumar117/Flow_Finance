import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { transactionSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";
import { TRANSACTION_TYPES } from "@/lib/constants";

export async function GET(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, parseInt(sp.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(sp.get("pageSize") ?? "25", 10) || 25));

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

  const sortable: Record<string, Prisma.TransactionOrderByWithRelationInput> = {
    date: { date: "desc" },
    amount: { amount: "desc" },
    note: { note: "asc" },
    createdAt: { createdAt: "desc" },
  };
  const sortBy = sp.get("sortBy");
  const orderBy: Prisma.TransactionOrderByWithRelationInput = sortable[sortBy ?? "date"] ?? sortable.date;
  if (sp.get("sortDir") === "asc") {
    // flip first key
    const key = Object.keys(orderBy)[0] as "date" | "amount" | "note" | "createdAt";
    orderBy[key] = "asc";
  }

  const [data, total] = await Promise.all([
    db.transaction.findMany({
      where,
      include: { account: { select: { id: true, name: true, type: true, currency: true } }, category: true },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.transaction.count({ where }),
  ]);

  return ok({ data, total, page, pageSize });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = transactionSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  const account = await db.account.findFirst({ where: { id: d.accountId, userId } });
  if (!account) return badRequest("Account not found");

  if (d.categoryId) {
    const cat = await db.category.findFirst({
      where: { OR: [{ userId }, { userId: null }], id: d.categoryId },
    });
    if (!cat) return badRequest("Category not found");
  }

  let amount: number;
  try {
    amount = parseAmountToCents(d.amount);
  } catch {
    return badRequest("Invalid amount");
  }

  const currency = d.currency || account.currency;
  const tx = await db.transaction.create({
    data: {
      userId,
      accountId: d.accountId,
      categoryId: d.categoryId || null,
      type: d.type,
      amount,
      currency,
      date: new Date(d.date),
      note: d.note || null,
    },
    include: { account: { select: { id: true, name: true, type: true } }, category: true },
  });

  return ok({ transaction: tx }, 201);
}
