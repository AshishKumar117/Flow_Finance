import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/api";
import { goalSchema, contributionSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.savingsGoal.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Goal not found");

  const body = await req.json().catch(() => null);
  const parsed = goalSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  let targetAmount: number;
  try {
    targetAmount = parseAmountToCents(d.targetAmount);
  } catch {
    return badRequest("Invalid target amount");
  }

  const goal = await db.savingsGoal.update({
    where: { id: existing.id },
    data: {
      name: d.name.trim(),
      targetAmount,
      targetDate: d.targetDate ? new Date(d.targetDate) : null,
      icon: d.icon || "target",
    },
  });

  return NextResponse.json({ goal });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.savingsGoal.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Goal not found");

  await db.savingsGoal.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}

/** Add a contribution to a goal (optionally recording a transfer expense). */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const goal = await db.savingsGoal.findFirst({ where: { id: params.id, userId } });
  if (!goal) return notFound("Goal not found");

  const body = await req.json().catch(() => null);
  const parsed = contributionSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  let amount: number;
  try {
    amount = parseAmountToCents(d.amount);
  } catch {
    return badRequest("Invalid amount");
  }
  if (amount <= 0) return badRequest("Contribution must be greater than zero");

  const date = new Date(d.date);
  const [contribution] = await db.$transaction([
    db.contribution.create({
      data: { goalId: goal.id, amount, date, note: d.note || null },
    }),
    db.savingsGoal.update({
      where: { id: goal.id },
      data: { currentAmount: { increment: amount } },
    }),
  ]);

  return NextResponse.json({ contribution }, { status: 201 });
}
