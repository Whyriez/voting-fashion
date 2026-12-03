import type { FavoriteRanking } from "@/lib/leaderboard-data";

export const STAGE_CHANNEL_NAME = "fashion-show-stage";
export const DEFAULT_COUNTDOWN_SECONDS = 10;
export const DEFAULT_REVEAL_DURATION_MS = 2600;
export const MAX_STAGE_RANK = 10;

export const COUNTDOWN_PRESETS = [
  { seconds: 5, label: "5 detik" },
  { seconds: 10, label: "10 detik" },
  { seconds: 15, label: "15 detik" },
  { seconds: 0, label: "Tanpa countdown" },
] as const;

export const REVEAL_DURATION_PRESETS = [
  { ms: 2000, label: "2 detik" },
  { ms: 2600, label: "2,6 detik" },
  { ms: 4000, label: "4 detik" },
  { ms: 5000, label: "5 detik" },
] as const;

export function isAdditionalStageRank(rank: number): boolean {
  return rank > 3 && rank <= MAX_STAGE_RANK;
}

export type StagePhase = "waiting" | "countdown" | "reveal" | "results";

export interface StageShowSnapshot {
  rankings: FavoriteRanking[];
  podium: FavoriteRanking[];
  revealRanks: number[];
  votingOpen: boolean;
  capturedAt: string;
}

export interface StageState {
  version: number;
  phase: StagePhase;
  countdownSeconds: number;
  revealDurationMs: number;
  countdownEndsAt: number | null;
  revealStartedAt: number | null;
  showAllRanks: boolean;
  show: StageShowSnapshot | null;
  updatedAt: string;
}

export type StageStateResponse = StageState & {
  serverNow: number;
};

export function broadcastStageState(state: StageStateResponse): void {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(STAGE_CHANNEL_NAME);
    channel.postMessage(state);
    channel.close();
  } catch {
    // Polling keeps stage displays synchronized when broadcasts are unavailable.
  }
}

export interface ResolvedStage {
  effectivePhase: StagePhase;
  remainingSeconds: number;
  activeRevealIndex: number | null;
  activeRank: number | null;
}

/**
 * Resolves the effective stage phase, countdown timer, and reveal rank
 * deterministically from server timestamps so projector displays stay in sync.
 */
export function resolveEffectiveStage(state: StageState, nowMs: number): ResolvedStage {
  if (state.phase === "waiting" || !state.show) {
    return {
      effectivePhase: "waiting",
      remainingSeconds: state.countdownSeconds,
      activeRevealIndex: null,
      activeRank: null,
    };
  }

  const revealDurationMs = Math.max(1000, state.revealDurationMs || DEFAULT_REVEAL_DURATION_MS);

  if (state.phase === "countdown" && state.countdownEndsAt !== null) {
    if (nowMs < state.countdownEndsAt) {
      return {
        effectivePhase: "countdown",
        remainingSeconds: Math.max(1, Math.ceil((state.countdownEndsAt - nowMs) / 1000)),
        activeRevealIndex: null,
        activeRank: null,
      };
    }

    const elapsed = Math.max(0, nowMs - state.countdownEndsAt);
    const idx = Math.floor(elapsed / revealDurationMs);
    if (idx < state.show.revealRanks.length) {
      return {
        effectivePhase: "reveal",
        remainingSeconds: 0,
        activeRevealIndex: idx,
        activeRank: state.show.revealRanks[idx] ?? null,
      };
    }

    return {
      effectivePhase: "results",
      remainingSeconds: 0,
      activeRevealIndex: null,
      activeRank: null,
    };
  }

  if (state.phase === "reveal" && state.revealStartedAt !== null) {
    const elapsed = Math.max(0, nowMs - state.revealStartedAt);
    const idx = Math.floor(elapsed / revealDurationMs);
    if (idx < state.show.revealRanks.length) {
      return {
        effectivePhase: "reveal",
        remainingSeconds: 0,
        activeRevealIndex: idx,
        activeRank: state.show.revealRanks[idx] ?? null,
      };
    }

    return {
      effectivePhase: "results",
      remainingSeconds: 0,
      activeRevealIndex: null,
      activeRank: null,
    };
  }

  return {
    effectivePhase: "results",
    remainingSeconds: 0,
    activeRevealIndex: null,
    activeRank: null,
  };
}
