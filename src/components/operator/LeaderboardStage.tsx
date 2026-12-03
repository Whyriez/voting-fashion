"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Crown, Expand, Medal, Minimize, Volume2, VolumeX } from "lucide-react";
import type { FavoriteRanking } from "@/lib/leaderboard-data";
import {
  resolveEffectiveStage,
  STAGE_CHANNEL_NAME,
  type StagePhase,
  type StageStateResponse,
} from "@/lib/stage-types";
import styles from "./LeaderboardStage.module.css";
import { useStageAudio } from "./useStageAudio";

const POLL_INTERVAL_MS = 900;
const particles = Array.from({ length: 33 }, (_, index) => ({
  x: 7 + (index * 37 % 86),
  delay: index % 9 * 95,
  drift: index % 2 ? 112 : -112,
  color: ["#A78135", "#51815A", "#2086A8", "#E29742"][index % 4],
}));
const scoreFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function RevealCard({ participant }: { participant: FavoriteRanking }) {
  const rankTier = participant.rank <= 3 ? participant.rank : 3;
  const RankIcon = rankTier === 1 ? Crown : Medal;
  const metaText = [participant.category, participant.outfitTitle]
    .filter(Boolean)
    .join(" • ");

  return (
    <article className={styles.revealCard} data-rank={rankTier}>
      <div className={styles.revealMedallion} data-rank={rankTier}>
        <RankIcon className="size-7" aria-hidden="true" />
      </div>

      <p className={styles.revealEyebrow}>
        Peringkat {participant.rank} · No. {String(participant.orderNo).padStart(2, "0")}
        {participant.isTied && " · Seri"}
      </p>

      <h2 className="font-editorial">{participant.name}</h2>

      {metaText && <p className={styles.revealMeta}>{metaText}</p>}

      <div className={styles.revealScorePill}>
        <strong className="tabular-nums">
          {scoreFormat.format(participant.voteCount)}
        </strong>
        <span>Suara</span>
      </div>
    </article>
  );
}

function PodiumShoutoutCard({ participant }: { participant: FavoriteRanking }) {
  const rankTier = participant.rank <= 3 ? participant.rank : 3;
  const RankIcon = rankTier === 1 ? Crown : Medal;
  const metaText = [participant.category, participant.outfitTitle]
    .filter(Boolean)
    .join(" • ");

  return (
    <article className={styles.podiumSlot} data-rank={rankTier}>
      <div className={styles.podiumMedallion} data-rank={rankTier} aria-hidden="true">
        <RankIcon className={rankTier === 1 ? "size-7" : "size-5"} />
      </div>

      <div className={styles.podiumPlaque} data-rank={rankTier}>
        <p className={styles.podiumEyebrow} data-rank={rankTier}>
          <span>
            Juara {participant.rank} · No. {String(participant.orderNo).padStart(2, "0")}
          </span>
          {participant.isTied && <em className={styles.podiumTieTag}>Seri</em>}
        </p>

        <h2 className="font-editorial" title={participant.name}>
          {participant.name}
        </h2>

        {metaText && (
          <p className={styles.podiumMeta} title={metaText}>
            {metaText}
          </p>
        )}
      </div>

      <div className={styles.pedestal} data-rank={rankTier}>
        <span className={styles.pedestalRank}>{participant.rank}</span>
        <div className={styles.pedestalScore}>
          <strong className="tabular-nums">
            {scoreFormat.format(participant.voteCount)}
          </strong>
          <span>suara</span>
        </div>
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
  const rankingSectionRef = useRef<HTMLElement>(null);
  const offsetRef = useRef<number>(initialState.serverNow - Date.now());
  const latestVersionRef = useRef<number>(initialState.version);
  const latestUpdatedAtRef = useRef<string>(initialState.updatedAt);

  const [stageState, setStageState] = useState<StageStateResponse>(initialState);
  const [nowMs, setNowMs] = useState<number>(() => Date.now() + offsetRef.current);
  const [fullscreen, setFullscreen] = useState(false);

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

  const prevPhaseRef = useRef<StagePhase>(resolved.effectivePhase);
  const prevShowAllRanksRef = useRef<boolean>(stageState.showAllRanks);

  // Keep Top 3 Podium centered on arrival; only scroll to #4+ when explicitly toggled on while in results
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const prevShowAll = prevShowAllRanksRef.current;
    prevPhaseRef.current = resolved.effectivePhase;
    prevShowAllRanksRef.current = stageState.showAllRanks;

    if (resolved.effectivePhase === "waiting") {
      stageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (resolved.effectivePhase === "results" && prevPhase !== "results") {
      stageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (resolved.effectivePhase === "results" && !prevShowAll && stageState.showAllRanks) {
      rankingSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (resolved.effectivePhase === "results" && prevShowAll && !stageState.showAllRanks) {
      stageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [resolved.effectivePhase, stageState.showAllRanks]);

  const FullscreenIcon = fullscreen ? Minimize : Expand;
  const show = stageState.show;
  const otherRankings = show ? show.rankings.filter((participant) => participant.rank > 3) : [];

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
                <div className={styles.revealGrid}>
                  {show.podium
                    .filter((participant) => participant.rank === resolved.activeRank)
                    .map((participant) => (
                      <RevealCard
                        key={participant.participantId}
                        participant={participant}
                      />
                    ))}
                </div>
              </div>
            )}

          {resolved.effectivePhase === "results" && show && (
            <div className={styles.results}>
              <h1 className="font-editorial" ref={headingRef} tabIndex={-1}>
                Podium <em>Juara</em>
              </h1>
              {show.votingOpen && (
                <p className={styles.provisional}>
                  Hasil sementara · Voting masih dibuka
                </p>
              )}

              <div className={styles.podiumStage} aria-label="Podium 3 besar">
                {show.podium.map((participant) => (
                  <PodiumShoutoutCard
                    key={participant.participantId}
                    participant={participant}
                  />
                ))}
              </div>
              <div className={styles.podiumPlinth} aria-hidden="true" />

              {stageState.showAllRanks && otherRankings.length > 0 && (
                <section
                  ref={rankingSectionRef}
                  className={styles.runnerSection}
                  id="stage-rankings"
                  aria-label="Peringkat lainnya"
                >
                  <p className={styles.runnerHeading}>Peringkat Lainnya</p>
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
                            {scoreFormat.format(participant.voteCount)}
                          </strong>
                          <span>suara</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
