import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MAX_FAVORITES, participantFields } from "@/lib/favorite-votes";
import { getVoterSession } from "@/lib/voter-auth";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const voter = await getVoterSession();
  if (!voter) return NextResponse.json({ error: "Masuk untuk memilih peserta." }, { status: 401 });

  const { id } = await params;
  const [event, participant, choices, criteria, ratings] = await Promise.all([
    prisma.eventSetting.findUnique({ where: { id: 1 }, select: { votingOpen: true, maxRating: true } }),
    prisma.participant.findUnique({ where: { id }, select: participantFields }),
    prisma.favoriteVote.findMany({ where: { voterId: voter.id }, select: { participantId: true } }),
    prisma.criterion.findMany({
      where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, description: true },
    }),
    prisma.favoriteRating.findMany({
      where: { voterId: voter.id, participantId: id, criterion: { isActive: true } },
      select: { criterionId: true, rating: true },
    }),
  ]);
  const hasVoted = choices.some((choice) => choice.participantId === id);
  if (!participant || (!participant.isActive && !hasVoted)) {
    return NextResponse.json({ error: "Peserta tidak tersedia." }, { status: 404 });
  }
  return NextResponse.json({
    event: { votingOpen: event?.votingOpen ?? false, maxRating: event?.maxRating ?? 10 },
    participant: { ...participant, hasVoted },
    selection: { limit: MAX_FAVORITES, used: choices.length },
    criteria,
    ratings: Object.fromEntries(ratings.map((entry) => [entry.criterionId, entry.rating])),
  }, { headers: { "Cache-Control": "no-store" } });
}
