import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/api";
import { categorySchema } from "@/lib/validation";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.category.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Category not found");

  const body = await req.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? "Invalid input");
  const d = parsed.data;

  const clash = await db.category.findFirst({
    where: { OR: [{ userId }, { userId: null }], name: d.name.trim(), NOT: { id: existing.id } },
  });
  if (clash) return badRequest("A category with this name already exists");

  const category = await db.category.update({
    where: { id: existing.id },
    data: {
      name: d.name.trim(),
      type: d.type,
      icon: d.icon || "tag",
      colorHex: d.colorHex || "#8b8b8b",
    },
  });

  return NextResponse.json({ category });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const existing = await db.category.findFirst({ where: { id: params.id, userId } });
  if (!existing) return notFound("Category not found");

  await db.category.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
