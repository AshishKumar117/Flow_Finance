import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/api";
import { transactionSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.transaction.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Transaction not found");

  const body = await req.json().catch(() => null);
  const parsed = transactionSchema.safeParse(body);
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

  const tx = await db.transaction.update({
    where: { id: existing.id },
    data: {
      accountId: d.accountId,
      categoryId: d.categoryId || null,
      type: d.type,
      amount,
      currency: d.currency || account.currency,
      date: new Date(d.date),
      note: d.note || null,
    },
    include: { account: { select: { id: true, name: true, type: true } }, category: true },
  });

  return NextResponse.json({ transaction: tx });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.transaction.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Transaction not found");

  await db.transaction.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
