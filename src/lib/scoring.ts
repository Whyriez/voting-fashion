export interface ScoringParticipant {
  id: string;
  orderNo: number;
  name: string;
  category: string | null;
  outfitTitle: string | null;
  photoUrl: string | null;
  isOnStage: boolean;
}

export interface ScoringCriterion {
  id: string;
  name: string;
  weight: number;
  sortOrder: number;
  isActive: boolean;
}

export interface ScoringEntry {
  voterId: string;
  participantId: string;
  criterionId: string;
  rating: number;
}

export interface NormalizedCriterion {
  id: string;
  name: string;
  weight: number;
  normalizedWeight: number;
  sortOrder: number;
}

export interface ScoringMeta {
  pointBudget: number;
  maxRating: number;
  totalPointsDistributed: number;
}

export interface ParticipantRanking {
  rank: number;
  isTied: boolean;
  participantId: string;
  orderNo: number;
  name: string;
  category: string | null;
  outfitTitle: string | null;
  photoUrl: string | null;
  isOnStage: boolean;
  hasVotes: boolean;
  totalVoters: number;
  totalRawPoints: number;
  weightedTotalScore: number;
  maxRatingCount: number;
  criterionTotals: Record<string, number>;
}

export interface LeaderboardComputation {
  scoringMeta: ScoringMeta;
  criteria: NormalizedCriterion[];
  rankings: ParticipantRanking[];
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Calculates Weighted SUM scores and 5-layer tie-broken rankings for the Point Budget system.
 *
 * Unvoted participants (totalRawPoints === 0 or totalVoters === 0) get weightedTotalScore = 0,
 * hasVotes = false, and are always placed at the bottom below all participants with points.
 *
 * Tie-breaker order for participants with hasVotes === true:
 * 1. weightedTotalScore (rounded to 4 decimals) DESC
 * 2. Active criterion totals (criterionTotals[id]) DESC, ordered by weight DESC then sortOrder ASC
 * 3. totalVoters (unique voters contributing > 0 points) DESC
 * 4. maxRatingCount (count of entries === maxRating) DESC
 * 5. Pure tie -> standard competition ranking (1, 1, 3) with isTied = true, ordered by orderNo ASC
 */
export function calculateLeaderboard(params: {
  participants: ScoringParticipant[];
  criteria: ScoringCriterion[];
  scores: ScoringEntry[];
  maxRating: number;
  pointBudget: number;
}): LeaderboardComputation {
  const safeMaxRating = params.maxRating > 0 ? params.maxRating : 10;
  const safePointBudget = params.pointBudget > 0 ? params.pointBudget : 200;

  const activeCriteria = params.criteria
    .filter((c) => c.isActive && c.weight > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const totalWeight = activeCriteria.reduce((acc, item) => acc + item.weight, 0);

  const normalizedCriteria: NormalizedCriterion[] = activeCriteria.map((c) => ({
    id: c.id,
    name: c.name,
    weight: c.weight,
    normalizedWeight: totalWeight > 0 ? c.weight / totalWeight : 0,
    sortOrder: c.sortOrder,
  }));

  const tieBreakerCriteria = [...normalizedCriteria].sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return a.sortOrder - b.sortOrder;
  });

  const activeCriterionIds = new Set(normalizedCriteria.map((c) => c.id));

  const statsByParticipant = new Map<
    string,
    {
      voterPoints: Map<string, number>;
      maxRatingCount: number;
      criterionTotals: Record<string, number>;
    }
  >();

  for (const participant of params.participants) {
    const initialTotals: Record<string, number> = {};
    for (const c of normalizedCriteria) {
      initialTotals[c.id] = 0;
    }
    statsByParticipant.set(participant.id, {
      voterPoints: new Map<string, number>(),
      maxRatingCount: 0,
      criterionTotals: initialTotals,
    });
  }

  for (const score of params.scores) {
    if (!activeCriterionIds.has(score.criterionId)) continue;
    const stats = statsByParticipant.get(score.participantId);
    if (!stats) continue;

    stats.criterionTotals[score.criterionId] =
      (stats.criterionTotals[score.criterionId] ?? 0) + score.rating;

    stats.voterPoints.set(
      score.voterId,
      (stats.voterPoints.get(score.voterId) ?? 0) + score.rating
    );

    if (score.rating === safeMaxRating) {
      stats.maxRatingCount += 1;
    }
  }

  let totalPointsDistributed = 0;

  const computed = params.participants.map((participant) => {
    const stats = statsByParticipant.get(participant.id)!;

    let totalVoters = 0;
    for (const pts of stats.voterPoints.values()) {
      if (pts > 0) {
        totalVoters += 1;
      }
    }

    let totalRawPoints = 0;
    let weightedExact = 0;
    for (const criterion of normalizedCriteria) {
      const critSum = stats.criterionTotals[criterion.id] ?? 0;
      totalRawPoints += critSum;
      weightedExact += critSum * criterion.normalizedWeight;
    }

    totalPointsDistributed += totalRawPoints;

    const hasVotes = totalRawPoints > 0 && totalVoters > 0;
    const weightedScoreSort = hasVotes ? roundTo(weightedExact, 4) : 0;
    const weightedTotalScore = hasVotes ? roundTo(weightedExact, 2) : 0;

    return {
      participant,
      hasVotes,
      totalVoters,
      totalRawPoints,
      maxRatingCount: stats.maxRatingCount,
      criterionTotals: stats.criterionTotals,
      weightedScoreSort,
      weightedTotalScore,
    };
  });

  type ComputedItem = (typeof computed)[number];

  function compareVotedTieLayers(a: ComputedItem, b: ComputedItem): number {
    if (b.weightedScoreSort !== a.weightedScoreSort) {
      return b.weightedScoreSort - a.weightedScoreSort;
    }

    for (const criterion of tieBreakerCriteria) {
      const totalB = b.criterionTotals[criterion.id] ?? 0;
      const totalA = a.criterionTotals[criterion.id] ?? 0;
      if (totalB !== totalA) {
        return totalB - totalA;
      }
    }

    if (b.totalVoters !== a.totalVoters) {
      return b.totalVoters - a.totalVoters;
    }

    if (b.maxRatingCount !== a.maxRatingCount) {
      return b.maxRatingCount - a.maxRatingCount;
    }

    return 0;
  }

  computed.sort((a, b) => {
    if (a.hasVotes !== b.hasVotes) {
      return a.hasVotes ? -1 : 1;
    }
    if (a.hasVotes && b.hasVotes) {
      const tieCmp = compareVotedTieLayers(a, b);
      if (tieCmp !== 0) return tieCmp;
    }
    return a.participant.orderNo - b.participant.orderNo;
  });

  const assignedRanks: number[] = [];
  const rankCounts = new Map<number, number>();

  for (let i = 0; i < computed.length; i++) {
    const item = computed[i];
    if (!item.hasVotes) {
      assignedRanks.push(i + 1);
      continue;
    }

    if (i > 0 && computed[i - 1].hasVotes) {
      const prev = computed[i - 1];
      if (compareVotedTieLayers(prev, item) === 0) {
        const prevRank = assignedRanks[i - 1];
        assignedRanks.push(prevRank);
        rankCounts.set(prevRank, (rankCounts.get(prevRank) ?? 0) + 1);
        continue;
      }
    }

    const rank = i + 1;
    assignedRanks.push(rank);
    rankCounts.set(rank, (rankCounts.get(rank) ?? 0) + 1);
  }

  const rankings: ParticipantRanking[] = computed.map((item, i) => {
    const rank = assignedRanks[i];
    const isTied = item.hasVotes && (rankCounts.get(rank) ?? 0) > 1;

    return {
      rank,
      isTied,
      participantId: item.participant.id,
      orderNo: item.participant.orderNo,
      name: item.participant.name,
      category: item.participant.category,
      outfitTitle: item.participant.outfitTitle,
      photoUrl: item.participant.photoUrl,
      isOnStage: item.participant.isOnStage,
      hasVotes: item.hasVotes,
      totalVoters: item.totalVoters,
      totalRawPoints: item.totalRawPoints,
      weightedTotalScore: item.weightedTotalScore,
      maxRatingCount: item.maxRatingCount,
      criterionTotals: item.criterionTotals,
    };
  });

  return {
    scoringMeta: {
      pointBudget: safePointBudget,
      maxRating: safeMaxRating,
      totalPointsDistributed,
    },
    criteria: normalizedCriteria,
    rankings,
  };
}
