import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME, resolveEventName } from "@/lib/event-brand.mjs";
import { evaluateRegistrationWindow } from "@/lib/registration";
import { getVoterSession } from "@/lib/voter-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const [eventSetting, activeCriteria, participants, voter] = await Promise.all([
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
        eventSubtitle: true,
        votingOpen: true,
        allowEditVote: true,
        maxRating: true,
        pointBudget: true,
        registrationOpen: true,
        registrationStartAt: true,
        registrationEndAt: true,
      },
    }),
    prisma.criterion.findMany({
      where: { isActive: true },
      select: { id: true },
    }),
    prisma.participant.findMany({
      where: { isActive: true },
      orderBy: [{ orderNo: "asc" }],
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
    getVoterSession(),
  ]);

  const myPointsByParticipant = new Map<string, number>();
  let usedPoints = 0;

  if (voter && activeCriteria.length > 0 && participants.length > 0) {
    const voterScores = await prisma.score.findMany({
      where: {
        voterId: voter.id,
        participantId: { in: participants.map((p) => p.id) },
        criterionId: { in: activeCriteria.map((c) => c.id) },
      },
      select: {
        participantId: true,
        rating: true,
      },
    });

    for (const row of voterScores) {
      usedPoints += row.rating;
      myPointsByParticipant.set(
        row.participantId,
        (myPointsByParticipant.get(row.participantId) ?? 0) + row.rating
      );
    }
  }

  const wallet = voter
    ? {
        pointBudget: eventSetting.pointBudget,
        usedPoints,
        remainingPoints: Math.max(0, eventSetting.pointBudget - usedPoints),
      }
    : null;

  return NextResponse.json(
    {
      event: {
        eventName: resolveEventName(eventSetting.eventName),
        eventSubtitle: eventSetting.eventSubtitle,
        votingOpen: eventSetting.votingOpen,
        allowEditVote: eventSetting.allowEditVote,
        maxRating: eventSetting.maxRating,
        pointBudget: eventSetting.pointBudget,
      },
      registration: evaluateRegistrationWindow({
        registrationOpen: eventSetting.registrationOpen,
        registrationStartAt: eventSetting.registrationStartAt,
        registrationEndAt: eventSetting.registrationEndAt,
      }),
      voter: voter
        ? {
            id: voter.id,
            name: voter.name,
            username: voter.username,
            satkerName: voter.satker.name,
          }
        : null,
      wallet,
      criteriaCount: activeCriteria.length,
      participants: participants.map((p) => {
        const myPoints = voter ? myPointsByParticipant.get(p.id) ?? 0 : 0;
        return {
          id: p.id,
          orderNo: p.orderNo,
          name: p.name,
          category: p.category,
          outfitTitle: p.outfitTitle,
          photoUrl: p.photoUrl,
          isOnStage: p.isOnStage,
          myPoints,
          hasVoted: myPoints > 0,
        };
      }),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
