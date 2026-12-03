import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MAX_FAVORITES, participantForVoting } from "@/lib/favorite-votes";
import { getVoterSession } from "@/lib/voter-auth";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const voter = await getVoterSession();
  if (!voter) return NextResponse.json({ error: "Masuk untuk memilih peserta." }, { status: 401 });

  const { id } = await params;
  const [event, participant, choices] = await Promise.all([
    prisma.eventSetting.findUnique({ where: { id: 1 }, select: { votingOpen: true } }),
    prisma.participant.findUnique({ where: { id }, select: participantForVoting }),
    prisma.favoriteVote.findMany({ where: { voterId: voter.id }, select: { participantId: true } }),
  ]);
  const hasVoted = choices.some((choice) => choice.participantId === id);
  if (!participant || (!participant.isActive && !hasVoted)) {
    return NextResponse.json({ error: "Peserta tidak tersedia." }, { status: 404 });
  }
  return NextResponse.json({
    event: { votingOpen: event?.votingOpen ?? false },
    participant: { ...participant, hasVoted },
    selection: { limit: MAX_FAVORITES, used: choices.length },
  }, { headers: { "Cache-Control": "no-store" } });
}
