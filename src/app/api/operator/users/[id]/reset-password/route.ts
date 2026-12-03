import { NextRequest, NextResponse } from "next/server";
import { hashPassword, requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { operatorResetPasswordSchema } from "@/lib/validators";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = operatorResetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Password baru tidak valid." },
      { status: 400 }
    );
  }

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

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.voter.update({
    where: { id },
    data: { passwordHash },
  });

  return NextResponse.json({
    success: true,
    message: "Password akun berhasil direset.",
  });
}
