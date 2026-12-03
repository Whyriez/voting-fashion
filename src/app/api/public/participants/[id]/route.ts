import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME } from "@/lib/event-brand.mjs";
import { getVoterSession } from "@/lib/voter-auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const voter = await getVoterSession();
  if (!voter) {
    return NextResponse.json(
      { error: "Silakan masuk dengan akun Anda terlebih dahulu untuk memberi poin." },
      { status: 401 }
    );
  }

  const { id } = await context.params;

  const [eventSetting, participant, criteria] = await Promise.all([
    prisma.eventSetting.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        eventName: DEFAULT_EVENT_NAME,
        eventSubtitle: "Berikan penilaian Anda untuk setiap peserta",
        votingOpen: false,
        allowEditVote: true,
        maxRating: 10,
        pointBudget: 200,
        registrationOpen: true,
      },
      select: {
        eventName: true,
        votingOpen: true,
        allowEditVote: true,
        maxRating: true,
        pointBudget: true,
      },
    }),
    prisma.participant.findFirst({
      where: { id, isActive: true },
      select: {
        id: true,
        orderNo: true,
        name: true,
        category: true,
        outfitTitle: true,
        photoUrl: true,
        isOnStage: true,
      },
    }),
    prisma.criterion.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
      },
    }),
  ]);

  if (!participant) {
    return NextResponse.json(
      { error: "Peserta tidak ditemukan atau tidak aktif." },
      { status: 404 }
    );
  }

  const myScores: Record<string, number> = {};
  for (const c of criteria) {
    myScores[c.id] = 0;
  }

  let usedPoints = 0;
  let myPointsOnThisParticipant = 0;

  if (criteria.length > 0) {
    const scores = await prisma.score.findMany({
      where: {
        voterId: voter.id,
        participant: { isActive: true },
        criterionId: { in: criteria.map((c) => c.id) },
      },
      select: {
        participantId: true,
        criterionId: true,
        rating: true,
      },
    });

    for (const s of scores) {
      usedPoints += s.rating;
      if (s.participantId === participant.id) {
        myScores[s.criterionId] = s.rating;
        myPointsOnThisParticipant += s.rating;
      }
    }
  }

  const usedOnOthers = Math.max(0, usedPoints - myPointsOnThisParticipant);
  const remainingPoints = Math.max(0, eventSetting.pointBudget - usedPoints);
  const maxSpendableHere = Math.max(0, eventSetting.pointBudget - usedOnOthers);

  return NextResponse.json(
    {
      event: eventSetting,
      voter: {
        id: voter.id,
        name: voter.name,
        username: voter.username,
        satkerName: voter.satker.name,
      },
      wallet: {
        pointBudget: eventSetting.pointBudget,
        usedPoints,
        remainingPoints,
        myPointsOnThisParticipant,
        maxSpendableHere,
      },
      participant,
      criteria,
      myScores,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
