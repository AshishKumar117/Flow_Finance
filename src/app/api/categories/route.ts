import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { badRequest, ok, requireUserId, unauthorized } from "@/lib/api";
import { categorySchema } from "@/lib/validation";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const categories = await db.category.findMany({
    where: { OR: [{ userId }, { userId: null }] },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });

  return ok({ data: categories });
}

export async function POST(req: NextRequest) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  const existing = await db.category.findFirst({
    where: { OR: [{ userId }, { userId: null }], name: d.name.trim() },
  });
  if (existing) return badRequest("A category with this name already exists");

  const category = await db.category.create({
    data: {
      userId,
      name: d.name.trim(),
      type: d.type,
      icon: d.icon || "tag",
      colorHex: d.colorHex || "#8b8b8b",
    },
  });

  return ok({ category }, 201);
}
