import { prisma } from "@/lib/prisma";

export interface FavoriteRanking {
  rank: number;
  participantId: string;
  orderNo: number;
  name: string;
  category: string | null;
  outfitTitle: string | null;
  photoUrl: string | null;
  voteCount: number;
  hasVotes: boolean;
  isTied: boolean;
}

export interface LeaderboardPayload {
  summary: {
    totalParticipants: number;
    totalUniqueVoters: number;
    totalVotes: number;
    votingOpen: boolean;
  };
  rankings: FavoriteRanking[];
  generatedAt: string;
}

export async function getOperatorLeaderboardData(): Promise<LeaderboardPayload> {
  const [event, participants, voters] = await prisma.$transaction([
    prisma.eventSetting.findUnique({ where: { id: 1 }, select: { votingOpen: true } }),
    prisma.participant.findMany({
      where: { isActive: true },
      select: {
        id: true, orderNo: true, name: true, category: true, outfitTitle: true, photoUrl: true,
        _count: { select: { favoriteVotes: true } },
      },
    }),
    prisma.favoriteVote.groupBy({
      by: ["voterId"],
      orderBy: { voterId: "asc" },
      where: { participant: { isActive: true } },
    }),
  ], { isolationLevel: "Serializable" });

  const sorted = participants.sort((a, b) =>
    b._count.favoriteVotes - a._count.favoriteVotes || a.orderNo - b.orderNo);
  let currentRank = 0;
  let totalVotes = 0;

  const rankings = sorted.map(({ id, _count, ...participant }, index) => {
    const voteCount = _count.favoriteVotes;
    const sameAsPrevious = index > 0 && sorted[index - 1]._count.favoriteVotes === voteCount;
    if (!sameAsPrevious || voteCount === 0) currentRank = index + 1;
    totalVotes += voteCount;
    return {
      ...participant,
      participantId: id,
      rank: currentRank,
      voteCount,
      hasVotes: voteCount > 0,
      isTied: voteCount > 0 &&
        (sameAsPrevious || sorted[index + 1]?._count.favoriteVotes === voteCount),
    };
  });

  return {
    summary: {
      totalParticipants: participants.length,
      totalUniqueVoters: voters.length,
      totalVotes,
      votingOpen: event?.votingOpen ?? false,
    },
    rankings,
    generatedAt: new Date().toISOString(),
  };
}
