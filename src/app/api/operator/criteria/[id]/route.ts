import { NextRequest, NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { criterionUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = criterionUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data pembaruan tidak valid." },
      { status: 400 }
    );
  }

  const existing = await prisma.criterion.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Aspek penilaian tidak ditemukan." }, { status: 404 });
  }

  const updated = await prisma.criterion.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ criterion: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { id } = await context.params;
  const existing = await prisma.criterion.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Aspek penilaian tidak ditemukan." }, { status: 404 });
  }

  await prisma.criterion.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
