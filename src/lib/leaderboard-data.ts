import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME } from "@/lib/event-brand.mjs";
import {
  calculateLeaderboard,
  type NormalizedCriterion,
  type ParticipantRanking,
  type ScoringMeta,
} from "@/lib/scoring";

export interface LeaderboardPayload {
  summary: {
    totalParticipants: number;
    totalActiveCriteria: number;
    totalUniqueVoters: number;
    totalPointsDistributed: number;
    votingOpen: boolean;
  };
  scoringMeta: ScoringMeta;
  criteria: NormalizedCriterion[];
  rankings: ParticipantRanking[];
  generatedAt: string;
}

export async function getOperatorLeaderboardData(): Promise<LeaderboardPayload> {
  const [eventSetting, participants, criteria] = await Promise.all([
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
      },
      select: {
        votingOpen: true,
        maxRating: true,
        pointBudget: true,
      },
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
    prisma.criterion.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        weight: true,
        sortOrder: true,
        isActive: true,
      },
    }),
  ]);

  const activeParticipantIds = participants.map((p) => p.id);
  const activeCriterionIds = criteria.map((c) => c.id);

  const scores =
    activeParticipantIds.length > 0 && activeCriterionIds.length > 0
      ? await prisma.score.findMany({
          where: {
            participantId: { in: activeParticipantIds },
            criterionId: { in: activeCriterionIds },
          },
          select: {
            voterId: true,
            participantId: true,
            criterionId: true,
            rating: true,
          },
        })
      : [];

  const voterTotals = new Map<string, number>();
  for (const s of scores) {
    voterTotals.set(s.voterId, (voterTotals.get(s.voterId) ?? 0) + s.rating);
  }
  let totalUniqueVoters = 0;
  for (const pts of voterTotals.values()) {
    if (pts > 0) totalUniqueVoters += 1;
  }

  const computed = calculateLeaderboard({
    participants,
    criteria,
    scores,
    maxRating: eventSetting.maxRating,
    pointBudget: eventSetting.pointBudget,
  });

  return {
    summary: {
      totalParticipants: participants.length,
      totalActiveCriteria: computed.criteria.length,
      totalUniqueVoters,
      totalPointsDistributed: computed.scoringMeta.totalPointsDistributed,
      votingOpen: eventSetting.votingOpen,
    },
    scoringMeta: computed.scoringMeta,
    criteria: computed.criteria,
    rankings: computed.rankings,
    generatedAt: new Date().toISOString(),
  };
}
