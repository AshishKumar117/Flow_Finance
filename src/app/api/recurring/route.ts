import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { recurringSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";
import { nextRunAfter } from "@/lib/recurrence";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const recurring = await db.recurringTransaction.findMany({
    where: { userId },
    include: { account: { select: { id: true, name: true, currency: true } }, category: true },
    orderBy: { nextRunDate: "asc" },
  });

  return ok({ data: recurring });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = recurringSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  const account = await db.account.findFirst({ where: { id: d.accountId, userId } });
  if (!account) return badRequest("Account not found");

  if (d.categoryId) {
    const cat = await db.category.findFirst({ where: { OR: [{ userId }, { userId: null }], id: d.categoryId } });
    if (!cat) return badRequest("Category not found");
  }

  let amount: number;
  try {
    amount = parseAmountToCents(d.amount);
  } catch {
    return badRequest("Invalid amount");
  }

  const start = new Date(d.startDate);
  const nextRunDate =
    start.getTime() > Date.now() ? start : nextRunAfter(start, d.frequency, d.interval);

  const recurring = await db.recurringTransaction.create({
    data: {
      userId,
      name: d.name.trim(),
      accountId: d.accountId,
      categoryId: d.categoryId || null,
      type: d.type,
      amount,
      currency: account.currency,
      frequency: d.frequency,
      interval: d.interval,
      startDate: start,
      nextRunDate,
      reviewBeforePosting: d.reviewBeforePosting ?? false,
      note: d.note || null,
    },
    include: { account: { select: { id: true, name: true, currency: true } }, category: true },
  });

  return ok({ recurring }, 201);
}
