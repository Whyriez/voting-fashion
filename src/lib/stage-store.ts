import fs from "node:fs";
import path from "node:path";
import { getOperatorLeaderboardData } from "@/lib/leaderboard-data";
import {
  DEFAULT_COUNTDOWN_SECONDS,
  DEFAULT_REVEAL_DURATION_MS,
  type StageShowSnapshot,
  type StageState,
} from "@/lib/stage-types";

const globalForStage = globalThis as typeof globalThis & {
  __fashionShowStageState?: StageState;
};

const STAGE_FILE_PATH = path.join(process.cwd(), ".tmp", "stage-state.json");

function createDefaultStageState(): StageState {
  return {
    version: 1,
    phase: "waiting",
    countdownSeconds: DEFAULT_COUNTDOWN_SECONDS,
    revealDurationMs: DEFAULT_REVEAL_DURATION_MS,
    countdownEndsAt: null,
    revealStartedAt: null,
    showAllRanks: false,
    show: null,
    updatedAt: new Date().toISOString(),
  };
}

function clampCountdownSeconds(value: number | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(120, Math.round(value)));
}

function clampRevealDurationMs(value: number | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(1000, Math.min(10000, Math.round(value)));
}

function loadInitialStageState(): StageState {
  if (globalForStage.__fashionShowStageState) {
    return globalForStage.__fashionShowStageState;
  }

  try {
    if (fs.existsSync(STAGE_FILE_PATH)) {
      const raw = fs.readFileSync(STAGE_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<StageState>;
      if (parsed && typeof parsed.version === "number" && typeof parsed.phase === "string") {
        const restored: StageState = {
          version: parsed.version,
          phase:
            parsed.phase === "countdown" || parsed.phase === "reveal" || parsed.phase === "results"
              ? parsed.phase
              : "waiting",
          countdownSeconds: clampCountdownSeconds(parsed.countdownSeconds, DEFAULT_COUNTDOWN_SECONDS),
          revealDurationMs: clampRevealDurationMs(parsed.revealDurationMs, DEFAULT_REVEAL_DURATION_MS),
          countdownEndsAt: typeof parsed.countdownEndsAt === "number" ? parsed.countdownEndsAt : null,
          revealStartedAt: typeof parsed.revealStartedAt === "number" ? parsed.revealStartedAt : null,
          showAllRanks: Boolean(parsed.showAllRanks),
          show: parsed.show ?? null,
          updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
        };
        globalForStage.__fashionShowStageState = restored;
        return restored;
      }
    }
  } catch {
    // Fallback cleanly to default state when file doesn't exist or FS is read-only
  }

  const initial = createDefaultStageState();
  globalForStage.__fashionShowStageState = initial;
  return initial;
}

function persistStageState(state: StageState): StageState {
  globalForStage.__fashionShowStageState = state;
  try {
    const dir = path.dirname(STAGE_FILE_PATH);
    fs.mkdirSync(dir, { recursive: true });
    const tempPath = `${STAGE_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(state), "utf8");
    fs.renameSync(tempPath, STAGE_FILE_PATH);
  } catch {
    // Ignore filesystem errors on read-only hosting environments; memory state stays active
  }
  return state;
}

function commitStageState(patch: Partial<StageState>): StageState {
  const current = loadInitialStageState();
  const next: StageState = {
    ...current,
    ...patch,
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
  };
  return persistStageState(next);
}

async function buildShowSnapshot(): Promise<
  { ok: true; show: StageShowSnapshot } | { ok: false; error: string }
> {
  const data = await getOperatorLeaderboardData();
  const rankings = data.rankings.filter((participant) => participant.hasVotes);
  if (rankings.length === 0) {
    return {
      ok: false,
      error: "Belum ada poin masuk. Peringkat bisa ditampilkan setelah peserta mendapat poin.",
    };
  }

  const podium = rankings.filter((participant) => participant.rank <= 3);
  const revealRanks = Array.from(new Set(podium.map((participant) => participant.rank))).reverse();

  return {
    ok: true,
    show: {
      rankings,
      podium,
      revealRanks,
      votingOpen: data.summary.votingOpen,
      capturedAt: new Date().toISOString(),
    },
  };
}

export function getStageState(): StageState {
  return loadInitialStageState();
}

export function updateStageConfig(input: {
  countdownSeconds?: number;
  revealDurationMs?: number;
}): StageState {
  const current = loadInitialStageState();
  return commitStageState({
    countdownSeconds: clampCountdownSeconds(input.countdownSeconds, current.countdownSeconds),
    revealDurationMs: clampRevealDurationMs(input.revealDurationMs, current.revealDurationMs),
  });
}

export async function startStageAnnouncement(input?: {
  countdownSeconds?: number;
  revealDurationMs?: number;
}): Promise<{ ok: true; state: StageState } | { ok: false; error: string }> {
  const current = loadInitialStageState();
  const snapshotResult = await buildShowSnapshot();
  if (!snapshotResult.ok) {
    return snapshotResult;
  }

  const countdownSeconds = clampCountdownSeconds(input?.countdownSeconds, current.countdownSeconds);
  const revealDurationMs = clampRevealDurationMs(input?.revealDurationMs, current.revealDurationMs);

  if (countdownSeconds === 0) {
    const state = commitStageState({
      phase: "results",
      countdownSeconds,
      revealDurationMs,
      countdownEndsAt: null,
      revealStartedAt: null,
      showAllRanks: false,
      show: snapshotResult.show,
    });
    return { ok: true, state };
  }

  const state = commitStageState({
    phase: "countdown",
    countdownSeconds,
    revealDurationMs,
    countdownEndsAt: Date.now() + countdownSeconds * 1000,
    revealStartedAt: null,
    showAllRanks: false,
    show: snapshotResult.show,
  });
  return { ok: true, state };
}

export function skipStageToResults(): StageState {
  const current = loadInitialStageState();
  if (!current.show) {
    return current;
  }
  return commitStageState({
    phase: "results",
    countdownEndsAt: null,
    revealStartedAt: null,
  });
}

export function setStageShowAllRanks(showAllRanks?: boolean): StageState {
  const current = loadInitialStageState();
  const nextValue = typeof showAllRanks === "boolean" ? showAllRanks : !current.showAllRanks;
  return commitStageState({
    showAllRanks: nextValue,
  });
}

export async function refreshStageResults(): Promise<
  { ok: true; state: StageState } | { ok: false; error: string }
> {
  const current = loadInitialStageState();
  const snapshotResult = await buildShowSnapshot();
  if (!snapshotResult.ok) {
    return snapshotResult;
  }

  const state = commitStageState({
    phase: "results",
    countdownEndsAt: null,
    revealStartedAt: null,
    showAllRanks: current.showAllRanks,
    show: snapshotResult.show,
  });
  return { ok: true, state };
}

export function resetStage(): StageState {
  return commitStageState({
    phase: "waiting",
    countdownEndsAt: null,
    revealStartedAt: null,
    showAllRanks: false,
    show: null,
  });
}
