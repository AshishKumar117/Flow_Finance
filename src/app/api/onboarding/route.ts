import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { CURRENCY_CODES } from "@/lib/constants";

const onboardingSchema = z.object({
  currency: z.string().min(1),
  accountName: z.string().trim().min(1).max(60).optional(),
  accountType: z.enum(["BANK", "CASH", "CARD", "WALLET", "INVESTMENT"]).optional(),
  accountCurrency: z.string().min(1).optional(),
});

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  if (!CURRENCY_CODES.includes(d.currency)) return badRequest("Invalid currency");

  if (d.accountName) {
    await db.account.create({
      data: {
        userId,
        name: d.accountName,
        type: d.accountType ?? "BANK",
        currency: d.accountCurrency || d.currency,
        openingBalance: 0,
      },
    });
  }

  await db.user.update({
    where: { id: userId },
    data: { currency: d.currency, onboarded: true },
  });

  return ok({ ok: true });
}
