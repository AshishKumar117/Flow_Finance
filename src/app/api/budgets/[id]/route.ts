import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/api";
import { budgetSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.budget.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Budget not found");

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

  const budget = await db.budget.update({
    where: { id: existing.id },
    data: { categoryId: d.categoryId, amount, period: d.period },
    include: { category: true },
  });

  return NextResponse.json({ budget });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.budget.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Budget not found");

  await db.budget.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
