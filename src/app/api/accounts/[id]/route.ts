import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/api";
import { accountSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.account.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Account not found");

  const body = await req.json().catch(() => null);

  // Partial update: allow isArchived toggling separately.
  if (typeof body?.isArchived === "boolean") {
    const updated = await db.account.update({
      where: { id: existing.id },
      data: { isArchived: body.isArchived },
    });
    return NextResponse.json({ account: updated });
  }

  const parsed = accountSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  let openingBalance: number;
  try {
    openingBalance = parseAmountToCents(d.openingBalance);
  } catch {
    return badRequest("Invalid opening balance");
  }

  const account = await db.account.update({
    where: { id: existing.id },
    data: { name: d.name.trim(), type: d.type, currency: d.currency, openingBalance },
  });

  return NextResponse.json({ account });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.account.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Account not found");

  const count = await db.transaction.count({ where: { accountId: existing.id } });
  if (count > 0) {
    return badRequest("This account has transactions. Archive it instead of deleting.");
  }

  await db.account.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
