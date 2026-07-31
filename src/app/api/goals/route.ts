import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { goalSchema } from "@/lib/validation";
import { parseAmountToCents } from "@/lib/money";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const goals = await db.savingsGoal.findMany({
    where: { userId },
    include: {
      contributions: { orderBy: { date: "desc" }, take: 100 },
    },
    orderBy: { createdAt: "asc" },
  });

  return ok({ data: goals });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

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
  if (targetAmount <= 0) return badRequest("Target amount must be greater than zero");

  const goal = await db.savingsGoal.create({
    data: {
      userId,
      name: d.name.trim(),
      targetAmount,
      currentAmount: 0,
      targetDate: d.targetDate ? new Date(d.targetDate) : null,
      icon: d.icon || "target",
    },
  });

  return ok({ goal }, 201);
}
