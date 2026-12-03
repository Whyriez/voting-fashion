"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronDown, Crown, Expand, Medal, Minimize, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { FavoriteRanking } from "@/lib/leaderboard-data";
import {
  broadcastStageState,
  isAdditionalStageRank,
  MAX_STAGE_RANK,
  resolveEffectiveStage,
  STAGE_CHANNEL_NAME,
  type StageStateResponse,
} from "@/lib/stage-types";
import styles from "./LeaderboardStage.module.css";
import { useStageAudio } from "./useStageAudio";
import { WinnerPodium } from "./WinnerPodium";

const POLL_INTERVAL_MS = 900;
const particles = Array.from({ length: 33 }, (_, index) => ({
  x: 7 + (index * 37 % 86),
  delay: index % 9 * 95,
  drift: index % 2 ? 112 : -112,
  color: ["#A78135", "#51815A", "#2086A8", "#E29742"][index % 4],
}));
const scoreFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function RevealCard({ participant }: { participant: FavoriteRanking }) {
  const rankTier = participant.rank <= 3 ? participant.rank : 3;
  const RankIcon = rankTier === 1 ? Crown : Medal;
  const metaText = [participant.category, participant.outfitTitle]
    .filter(Boolean)
    .join(" • ");

  return (
    <article className={styles.revealCard} data-rank={rankTier}>
      <span className={styles.revealMedallion} data-rank={rankTier} aria-hidden="true">
        <RankIcon />
      </span>

      <p className={styles.revealEyebrow}>
        Peringkat {participant.rank} · No. {String(participant.orderNo).padStart(2, "0")}
        {participant.isTied && " · Seri"}
      </p>

      <h2 className="font-editorial">{participant.name}</h2>

      {metaText && <p className={styles.revealMeta}>{metaText}</p>}

      <div className={styles.revealScorePill}>
        <strong className="tabular-nums">
          {scoreFormat.format(participant.weightedTotalScore)}
        </strong>
        <span>Skor berbobot</span>
      </div>
    </article>
  );
}

export function LeaderboardStage({
  eventName,
  initialState,
}: {
  eventName: string;
  initialState: StageStateResponse;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const offsetRef = useRef<number>(initialState.serverNow - Date.now());
  const latestVersionRef = useRef<number>(initialState.version);
  const latestUpdatedAtRef = useRef<string>(initialState.updatedAt);

  const [stageState, setStageState] = useState<StageStateResponse>(initialState);
  const [nowMs, setNowMs] = useState<number>(() => Date.now() + offsetRef.current);
  const [fullscreen, setFullscreen] = useState(false);
  const [rankToggleBusy, setRankToggleBusy] = useState(false);
  const [rankToggleError, setRankToggleError] = useState("");

  const applyIncomingState = useCallback((incoming: StageStateResponse) => {
    offsetRef.current = incoming.serverNow - Date.now();
    setNowMs(Date.now() + offsetRef.current);

    if (
      incoming.version !== latestVersionRef.current ||
      incoming.updatedAt !== latestUpdatedAtRef.current
    ) {
      latestVersionRef.current = incoming.version;
      latestUpdatedAtRef.current = incoming.updatedAt;
      setStageState(incoming);
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement === stageRef.current) {
        await document.exitFullscreen();
      } else {
        await stageRef.current?.requestFullscreen();
      }
    } catch {
      // Ignore if browser rejects fullscreen request outside user gesture
    }
  }, []);

  useEffect(() => {
    function syncFullscreen() {
      const active = document.fullscreenElement === stageRef.current;
      setFullscreen(active);
      if (active) {
        stageRef.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        void toggleFullscreen();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleFullscreen]);

  // Listen to same-browser control panel broadcasts for instant 0ms updates
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(STAGE_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<StageStateResponse>) => {
      if (event.data && typeof event.data.version === "number") {
        if (event.data.version >= latestVersionRef.current) {
          applyIncomingState(event.data);
        }
      }
    };
    return () => channel.close();
  }, [applyIncomingState]);

  // Poll server stage state so separate devices/browsers stay synchronized
  useEffect(() => {
    let active = true;

    async function syncFromServer() {
      try {
        const response = await fetch("/api/operator/stage", {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        if (!active || !response.ok) return;
        const data = (await response.json()) as StageStateResponse;
        if (active && typeof data.version === "number") {
          applyIncomingState(data);
        }
      } catch {
        // Keep last valid state cleanly on transient network hiccup
      }
    }

    const pollTimer = window.setInterval(syncFromServer, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(pollTimer);
    };
  }, [applyIncomingState]);

  const resolved = resolveEffectiveStage(stageState, nowMs);
  const { enabled: audioEnabled, toggleAudio } = useStageAudio(resolved);
  const [audioError, setAudioError] = useState(false);
  const isTimedPhase =
    resolved.effectivePhase === "countdown" || resolved.effectivePhase === "reveal";

  // Smooth tick loop during countdown & reveal phases
  useEffect(() => {
    if (!isTimedPhase) return;
    const tickTimer = window.setInterval(() => {
      setNowMs(Date.now() + offsetRef.current);
    }, 80);
    return () => window.clearInterval(tickTimer);
  }, [isTimedPhase]);

  useEffect(() => {
    if (resolved.effectivePhase !== "waiting") {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [resolved.effectivePhase, resolved.activeRank]);

  useEffect(() => {
    if (resolved.effectivePhase === "waiting" || resolved.effectivePhase === "results") {
      stageRef.current?.scrollTo({ top: 0 });
      window.scrollTo({ top: 0 });
    }
    setRankToggleError("");
  }, [resolved.effectivePhase]);

  async function toggleAdditionalRanks() {
    if (rankToggleBusy) return;
    setRankToggleBusy(true);
    setRankToggleError("");
    try {
      const response = await fetch("/api/operator/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_all_ranks", showAllRanks: !stageState.showAllRanks }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error();

      const nextState = (await response.json()) as StageStateResponse;
      applyIncomingState(nextState);
      broadcastStageState(nextState);
    } catch {
      setRankToggleError("Daftar peringkat belum bisa diperbarui. Coba lagi.");
    } finally {
      setRankToggleBusy(false);
    }
  }

  const FullscreenIcon = fullscreen ? Minimize : Expand;
  const show = stageState.show;
  const otherRankings = show?.rankings.filter(({ rank }) => isAdditionalStageRank(rank)) ?? [];
  const revealMembers = show?.podium.filter((participant) => participant.rank === resolved.activeRank) ?? [];

  return (
    <div
      ref={stageRef}
      tabIndex={-1}
      className={styles.stage}
      data-phase={resolved.effectivePhase}
      onDoubleClick={() => void toggleFullscreen()}
    >
      <button
        type="button"
        className={styles.fullscreenCorner}
        onClick={(event) => {
          event.stopPropagation();
          void toggleFullscreen();
        }}
        aria-label={fullscreen ? "Keluar layar penuh (F)" : "Layar penuh (F)"}
        title={fullscreen ? "Keluar layar penuh (F)" : "Layar penuh (F)"}
      >
        <FullscreenIcon className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`${styles.fullscreenCorner} ${styles.audioCorner}`}
        aria-label={audioEnabled ? "Bisukan suara panggung" : "Aktifkan suara panggung"}
        title={audioEnabled ? "Bisukan suara panggung" : "Aktifkan suara panggung"}
        aria-pressed={audioEnabled}
        onClick={() => {
          setAudioError(false);
          void toggleAudio().catch(() => setAudioError(true));
        }}
      >
        {audioEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
        <span>{audioEnabled ? "Suara aktif" : "Aktifkan suara"}</span>
      </button>
      {audioError && <p role="status" className={styles.audioError}>Audio tidak dapat dibuka. Ketuk tombol suara untuk mencoba lagi.</p>}

      <main className={styles.screen} data-wide={resolved.effectivePhase === "results"}>
        {resolved.effectivePhase === "countdown" && <div className={styles.countdownGlow} aria-hidden="true" />}
        {(resolved.effectivePhase === "results" || resolved.activeRank === 1) && (
          <div className={styles.celebration} key={`${show?.capturedAt}-${resolved.effectivePhase}`} aria-hidden="true">
            {particles.map((particle, index) => (
              <span key={index} style={{
                "--particle-left": `${particle.x}%`,
                "--particle-delay": `${particle.delay}ms`,
                "--particle-drift": `${particle.drift}px`,
                "--particle-color": particle.color,
              } as CSSProperties} />
            ))}
          </div>
        )}
        <div className={styles.screenContent}>
          <p className={styles.event}>
            <img
              src="/images/bps-logo.png"
              alt="Logo BPS"
              className="size-4 shrink-0 object-contain"
              aria-hidden="true"
            />
            {eventName}
          </p>

          {resolved.effectivePhase === "waiting" && (
            <div className={styles.opener}>
              <h1 className="font-editorial">
                Panggung
                <br />
                <em>Pengumuman</em>
              </h1>
              <p>Hasil akan ditampilkan saat panitia memulai pengumuman.</p>
            </div>
          )}

          {resolved.effectivePhase === "countdown" && (
            <div className={styles.countdown}>
              <h1 className={styles.label} ref={headingRef} tabIndex={-1}>
                Pengumuman dimulai dalam
              </h1>
              <div
                className={styles.clock}
                role="timer"
                aria-label={`${resolved.remainingSeconds} detik`}
              >
                <span key={resolved.remainingSeconds}>{resolved.remainingSeconds}</span>
              </div>
            </div>
          )}

          {resolved.effectivePhase === "reveal" &&
            show &&
            resolved.activeRank !== null && (
              <div className={styles.reveal} key={resolved.activeRank}>
                <h1 className="font-editorial" ref={headingRef} tabIndex={-1}>
                  Peringkat <em>{resolved.activeRank}</em>
                </h1>
                {show.votingOpen && (
                  <p className={styles.provisional}>
                    Hasil sementara · Voting masih dibuka
                  </p>
                )}
                <div className={styles.revealGrid} data-shared={revealMembers.length > 1}>
                  {revealMembers.map((participant) => (
                    <RevealCard
                      key={participant.participantId}
                      participant={participant}
                    />
                  ))}
                </div>
              </div>
            )}

          {resolved.effectivePhase === "results" && show && (
            <div className={styles.results} data-expanded={stageState.showAllRanks && otherRankings.length > 0}>
              <h1 className="font-editorial" ref={headingRef} tabIndex={-1}>
                Podium <em>Juara</em>
              </h1>
              {show.votingOpen && (
                <p className={styles.provisional}>
                  Hasil sementara · Voting masih dibuka
                </p>
              )}

              <WinnerPodium key={show.capturedAt} standings={show.podium} />

              {otherRankings.length > 0 && (
                <>
                  <Button
                    variant="secondary"
                    className={styles.rankToggle}
                    aria-expanded={stageState.showAllRanks}
                    aria-controls="stage-rankings"
                    aria-busy={rankToggleBusy}
                    disabled={rankToggleBusy}
                    onClick={() => void toggleAdditionalRanks()}
                    onDoubleClick={(event) => event.stopPropagation()}
                  >
                    Lihat {stageState.showAllRanks ? "podium saja" : `peringkat 4–${MAX_STAGE_RANK}`}
                    <ChevronDown className="size-4" aria-hidden="true" />
                  </Button>
                  {rankToggleError && <p className={styles.rankToggleError} role="alert">{rankToggleError}</p>}
                  <div
                    className={styles.runnerDisclosure}
                    data-expanded={stageState.showAllRanks}
                    inert={!stageState.showAllRanks}
                    aria-hidden={!stageState.showAllRanks}
                  >
                    <div className={styles.runnerClip}>
                      <section className={styles.runnerSection} id="stage-rankings" aria-labelledby="stage-rankings-title">
                        <h2 className={styles.runnerHeading} id="stage-rankings-title">Peringkat 4–{MAX_STAGE_RANK}</h2>
                        <ul className={styles.runnerList}>
                          {otherRankings.map((participant) => (
                            <li key={participant.participantId} className={styles.runnerRow}>
                              <span className={`${styles.runnerRank} tabular-nums`}>
                                #{participant.rank}
                              </span>
                              <div className={styles.runnerInfo}>
                                <div className={styles.runnerNameRow}>
                                  <strong>{participant.name}</strong>
                                  {participant.isTied && (
                                    <span className={styles.runnerTieBadge}>Seri</span>
                                  )}
                                </div>
                                <p className={styles.runnerMeta}>
                                  No. {String(participant.orderNo).padStart(2, "0")}
                                  {participant.category && ` · ${participant.category}`}
                                </p>
                              </div>
                              <div className={styles.runnerScorePill}>
                                <strong className="tabular-nums">
                                  {scoreFormat.format(participant.weightedTotalScore)}
                                </strong>
                                <span>Skor</span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </section>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
