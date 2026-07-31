import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { accountSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";
import { CURRENCY_CODES } from "@/lib/constants";

export async function GET(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const sp = req.nextUrl.searchParams;
  const includeArchived = sp.get("includeArchived") === "true";

  const accounts = await db.account.findMany({
    where: { userId, ...(includeArchived ? {} : { isArchived: false }) },
    include: {
      _count: { select: { transactions: true } },
    },
    orderBy: [{ isArchived: "asc" }, { createdAt: "asc" }],
  });

  // Compute live balances: opening + sum(income) - sum(expense) per account.
  const balances = await db.transaction.groupBy({
    by: ["accountId"],
    where: { userId },
    _sum: { amount: true },
  });
  const byAccount = new Map(balances.map((b) => [b.accountId, b._sum.amount ?? 0]));

  const result = accounts.map((a) => ({
    ...a,
    balance: a.openingBalance + (byAccount.get(a.id) ?? 0),
  }));

  return ok({ data: result });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = accountSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  if (!CURRENCY_CODES.includes(d.currency)) return badRequest("Invalid currency");

  let openingBalance: number;
  try {
    openingBalance = parseAmountToCents(d.openingBalance);
  } catch {
    return badRequest("Invalid opening balance");
  }

  const account = await db.account.create({
    data: {
      userId,
      name: d.name.trim(),
      type: d.type,
      currency: d.currency,
      openingBalance,
    },
  });

  return ok({ account }, 201);
}
