import { NextRequest, NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resetVotesSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = resetVotesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          'Konfirmasi harus bertuliskan "RESET VOTING".',
      },
      { status: 400 }
    );
  }

  // Only delete Score records so registered Voter accounts remain intact.
  const deletedScores = await prisma.score.deleteMany();

  return NextResponse.json({
    success: true,
    message:
      "Seluruh data skor voting berhasil dihapus. Akun penonton terdaftar tetap dipertahankan.",
    deletedScores: deletedScores.count,
  });
}
