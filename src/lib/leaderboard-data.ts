import { prisma } from "@/lib/prisma";
import { participantFields } from "@/lib/favorite-votes";
import {
  calculateLeaderboard,
  type NormalizedCriterion,
  type ParticipantRanking,
} from "@/lib/scoring";

export type FavoriteRanking = ParticipantRanking;

export interface LeaderboardPayload {
  summary: {
    totalParticipants: number;
    totalUniqueVoters: number;
    totalVotes: number;
    votingOpen: boolean;
  };
  criteria: NormalizedCriterion[];
  rankings: FavoriteRanking[];
  generatedAt: string;
}

export async function getOperatorLeaderboardData(): Promise<LeaderboardPayload> {
  const [event, participants, criteria, scores] = await prisma.$transaction([
    prisma.eventSetting.findUnique({ where: { id: 1 }, select: { votingOpen: true, maxRating: true } }),
    prisma.participant.findMany({
      where: { isActive: true },
      select: participantFields,
    }),
    prisma.criterion.findMany({
      where: { isActive: true, weight: { gt: 0 } },
      select: { id: true, name: true, weight: true, sortOrder: true, isActive: true },
    }),
    prisma.favoriteRating.findMany({
      where: { vote: { participant: { isActive: true } }, criterion: { isActive: true, weight: { gt: 0 } } },
      select: { voterId: true, participantId: true, criterionId: true, rating: true },
    }),
  ], { isolationLevel: "Serializable" });

  const results = calculateLeaderboard({ participants, criteria, scores, maxRating: event?.maxRating ?? 10 });
  return {
    summary: {
      totalParticipants: participants.length,
      totalUniqueVoters: new Set(scores.map((score) => score.voterId)).size,
      totalVotes: results.rankings.reduce((total, participant) => total + participant.totalVoters, 0),
      votingOpen: event?.votingOpen ?? false,
    },
    ...results,
    generatedAt: new Date().toISOString(),
  };
}
