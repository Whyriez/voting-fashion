import { NextRequest, NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resetVotesSchema } from "@/lib/validators";
import { resetStage } from "@/lib/stage-store";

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

  const deletedVotes = await prisma.favoriteVote.deleteMany();
  resetStage();

  return NextResponse.json({
    success: true,
    message:
      "Seluruh suara pada sesi ini berhasil dihapus.",
    deletedVotes: deletedVotes.count,
  });
}
