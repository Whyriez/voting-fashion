import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME, resolveEventName } from "@/lib/event-brand.mjs";
import { MAX_FAVORITES, participantForVoting } from "@/lib/favorite-votes";
import { evaluateRegistrationWindow } from "@/lib/registration";
import { getVoterSession } from "@/lib/voter-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const [event, voter] = await Promise.all([
    prisma.eventSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1, eventName: DEFAULT_EVENT_NAME } }),
    getVoterSession(),
  ]);
  const choices = voter ? await prisma.favoriteVote.findMany({
    where: { voterId: voter.id }, select: { participantId: true },
  }) : [];
  const chosen = new Set(choices.map((choice) => choice.participantId));
  const participants = await prisma.participant.findMany({
    where: { OR: [{ isActive: true }, { id: { in: [...chosen] } }] },
    orderBy: { orderNo: "asc" },
    select: participantForVoting,
  });

  return NextResponse.json({
    event: { eventName: resolveEventName(event.eventName), eventSubtitle: event.eventSubtitle, votingOpen: event.votingOpen },
    registration: evaluateRegistrationWindow(event),
    voter: voter ? { id: voter.id, name: voter.name, username: voter.username, satkerName: voter.satker.name } : null,
    selection: { limit: MAX_FAVORITES, used: chosen.size },
    participants: participants.map((participant) => ({ ...participant, hasVoted: chosen.has(participant.id) })),
  }, { headers: { "Cache-Control": "no-store" } });
}
