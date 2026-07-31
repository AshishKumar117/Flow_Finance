import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/api";
import { recurringSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";
import { addInterval, nextRunAfter } from "@/lib/recurrence";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.recurringTransaction.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Recurring rule not found");

  const body = await req.json().catch(() => null);

  // Support partial toggles (isActive, reviewBeforePosting, nextRunDate)
  if (body && !body.name) {
    const data: Record<string, unknown> = {};
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (typeof body.reviewBeforePosting === "boolean") data.reviewBeforePosting = body.reviewBeforePosting;
    if (body.nextRunDate) data.nextRunDate = new Date(body.nextRunDate);
    if (Object.keys(data).length === 0) return badRequest("Nothing to update");
    const updated = await db.recurringTransaction.update({ where: { id: existing.id }, data });
    return NextResponse.json({ recurring: updated });
  }

  const parsed = recurringSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  const account = await db.account.findFirst({ where: { id: d.accountId, userId } });
  if (!account) return badRequest("Account not found");

  let amount: number;
  try {
    amount = parseAmountToCents(d.amount);
  } catch {
    return badRequest("Invalid amount");
  }

  const start = new Date(d.startDate);
  const nextRunDate =
    start.getTime() > Date.now() ? start : nextRunAfter(start, d.frequency, d.interval);

  const updated = await db.recurringTransaction.update({
    where: { id: existing.id },
    data: {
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
  });

  return NextResponse.json({ recurring: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.recurringTransaction.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Recurring rule not found");

  await db.recurringTransaction.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}

/** Post a single instance of a recurring rule right now. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const rule = await db.recurringTransaction.findFirst({ where: { id: params.id, userId } });
  if (!rule) return notFound("Recurring rule not found");

  await db.transaction.create({
    data: {
      userId,
      accountId: rule.accountId,
      categoryId: rule.categoryId,
      type: rule.type,
      amount: rule.amount,
      currency: rule.currency,
      date: new Date(),
      note: rule.note || rule.name,
      isRecurring: true,
      recurrenceRule: rule.frequency,
    },
  });

  const nextRunDate = addInterval(rule.nextRunDate, rule.frequency as never, rule.interval);
  const updated = await db.recurringTransaction.update({
    where: { id: rule.id },
    data: { nextRunDate, lastRunDate: new Date() },
  });

  return NextResponse.json({ ok: true, nextRunDate: updated.nextRunDate });
}
