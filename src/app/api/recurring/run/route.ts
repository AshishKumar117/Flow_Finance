import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, requireUserId, unauthorized } from "@/lib/api";
import { addInterval } from "@/lib/recurrence";

/**
 * Generates transactions for every due recurring rule.
 *
 * Triggered by a Vercel Cron job (`/api/recurring/run` in vercel.json) or by a
 * signed-in user from the UI. The cron caller authenticates with the
 * `CRON_SECRET` bearer token (or Vercel's `x-vercel-cron` header).
 */
export async function POST(req: NextRequest) {
  const authz = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  const isCronCall =
    (cronSecret && authz === `Bearer ${cronSecret}`) || req.headers.get("x-vercel-cron") === "1";

  let scopedUserIds: string[] | null = null;
  if (!isCronCall) {
    const userId = await requireUserId();
    if (!userId) return unauthorized();
    scopedUserIds = [userId];
  }

  const now = new Date();
  const rules = await db.recurringTransaction.findMany({
    where: {
      isActive: true,
      nextRunDate: { lte: now },
      ...(scopedUserIds ? { userId: { in: scopedUserIds } } : {}),
    },
    include: { account: true },
  });

  let generated = 0;
  let skippedForReview = 0;
  const MAX_PER_RULE = 3; // avoid huge backfills

  for (const rule of rules) {
    let next = new Date(rule.nextRunDate);
    let createdForRule = 0;
    while (next.getTime() <= now.getTime() && createdForRule < MAX_PER_RULE) {
      if (rule.reviewBeforePosting) {
        skippedForReview++;
        next = addInterval(next, rule.frequency as never, rule.interval);
        createdForRule++;
        break;
      }
      await db.transaction.create({
        data: {
          userId: rule.userId,
          accountId: rule.accountId,
          categoryId: rule.categoryId,
          type: rule.type,
          amount: rule.amount,
          currency: rule.currency,
          date: next,
          note: rule.note || rule.name,
          isRecurring: true,
          recurrenceRule: rule.frequency,
        },
      });
      generated++;
      next = addInterval(next, rule.frequency as never, rule.interval);
      createdForRule++;
    }
    await db.recurringTransaction.update({
      where: { id: rule.id },
      data: { nextRunDate: next, lastRunDate: now },
    });
  }

  return ok({
    generated,
    skippedForReview,
    processed: rules.length,
    ranAt: now.toISOString(),
  });
}
