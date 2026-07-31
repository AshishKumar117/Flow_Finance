import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return unauthorized();

  const rates = await db.exchangeRate.findMany({ where: { userId }, orderBy: { targetCurrency: "asc" } });
  return ok({ data: rates, baseCurrency: user.currency });
}

/** Bulk upsert rates for the user's base currency. Body: { rates: [{ targetCurrency, rate }] } */
export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return unauthorized();

  const body = await req.json().catch(() => null);
  const rows = Array.isArray(body?.rates) ? body.rates : [];
  if (rows.length === 0) return badRequest("No rates provided");

  const out: { targetCurrency: string; rate: number }[] = [];
  for (const row of rows) {
    if (!row?.targetCurrency) continue;
    const rate = Number(row.rate);
    if (!isFinite(rate) || rate <= 0) continue;
    await db.exchangeRate.upsert({
      where: {
        userId_baseCurrency_targetCurrency: {
          userId,
          baseCurrency: user.currency,
          targetCurrency: row.targetCurrency,
        },
      },
      update: { rate },
      create: { userId, baseCurrency: user.currency, targetCurrency: row.targetCurrency, rate },
    });
    out.push({ targetCurrency: row.targetCurrency, rate });
  }

  return ok({ data: out });
}
