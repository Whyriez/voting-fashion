import { NextRequest, NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { id } = await context.params;
  const existing = await prisma.voter.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Akun pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  await prisma.voter.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
