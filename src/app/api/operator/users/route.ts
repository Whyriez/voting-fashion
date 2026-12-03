import { NextRequest, NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const satkerId = searchParams.get("satkerId")?.trim() ?? "";

  const [voters, satkers, activeParticipants, activeCriteria] = await Promise.all([
    prisma.voter.findMany({
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        username: true,
        satkerId: true,
        createdAt: true,
        lastSeenAt: true,
        satker: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        scores: {
          select: {
            participantId: true,
            criterionId: true,
            rating: true,
          },
        },
      },
    }),
    prisma.satker.findMany({
      orderBy: [{ code: "asc" }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
      },
    }),
    prisma.participant.findMany({
      where: { isActive: true },
      select: { id: true },
    }),
    prisma.criterion.findMany({
      where: { isActive: true },
      select: { id: true },
    }),
  ]);

  const activeParticipantIds = new Set(activeParticipants.map((p) => p.id));
  const activeCriterionIds = new Set(activeCriteria.map((c) => c.id));

  const enriched = voters.map((v) => {
    let usedPoints = 0;
    const votedParticipantSet = new Set<string>();

    for (const s of v.scores) {
      if (
        activeParticipantIds.has(s.participantId) &&
        activeCriterionIds.has(s.criterionId) &&
        s.rating > 0
      ) {
        usedPoints += s.rating;
        votedParticipantSet.add(s.participantId);
      }
    }

    return {
      id: v.id,
      name: v.name,
      username: v.username,
      satkerId: v.satkerId,
      satker: v.satker,
      usedPoints,
      participantsVoted: votedParticipantSet.size,
      createdAt: v.createdAt.toISOString(),
      lastSeenAt: v.lastSeenAt.toISOString(),
    };
  });

  const activeVotersCount = enriched.filter((u) => u.usedPoints > 0).length;
  const summary = {
    totalUsers: enriched.length,
    activeVotersCount,
    inactiveVotersCount: enriched.length - activeVotersCount,
  };

  const filtered = enriched.filter((u) => {
    if (satkerId && u.satkerId !== satkerId) return false;
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.satker.name.toLowerCase().includes(q) ||
      (u.satker.code?.toLowerCase().includes(q) ?? false)
    );
  });

  return NextResponse.json(
    {
      summary,
      satkers,
      users: filtered,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
