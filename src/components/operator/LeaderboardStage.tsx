"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Expand, Minimize, Trophy } from "lucide-react";
import { ParticipantAvatar } from "@/components/voter/ParticipantAvatar";
import type { ParticipantRanking } from "@/lib/scoring";
import {
  resolveEffectiveStage,
  STAGE_CHANNEL_NAME,
  type StageStateResponse,
} from "@/lib/stage-types";
import styles from "./LeaderboardStage.module.css";

const POLL_INTERVAL_MS = 900;
const scoreFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function StageCard({ participant }: { participant: ParticipantRanking }) {
  return (
    <article className={styles.podiumCard} data-first={participant.rank === 1}>
      <ParticipantAvatar
        name={participant.name}
        photoUrl={participant.photoUrl}
        sizeClass={styles.portrait}
        roundedClass="rounded-none border-0"
        loading="eager"
        editorial
      />
      <div className={styles.podiumInfo}>
        <p className={styles.rankMark}>
          {participant.rank === 1 && <Trophy className="size-4" aria-hidden="true" />}
          Peringkat {participant.rank}
          {participant.isTied && " • Seri"}
        </p>
        <h2 className="font-editorial">{participant.name}</h2>
        <p className={styles.participantMeta}>
          No. {String(participant.orderNo).padStart(2, "0")}
          {participant.category && ` · ${participant.category}`}
        </p>
        <p className={styles.score}>
          <strong>{scoreFormat.format(participant.weightedTotalScore)}</strong>
          <span>Skor berbobot</span>
        </p>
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
      setFullscreen(document.fullscreenElement === stageRef.current);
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

  // Scroll smoothly to full rankings list when operator toggles it on, or back to top when hidden/reset
  useEffect(() => {
    if (resolved.effectivePhase === "waiting") {
      stageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (resolved.effectivePhase === "results" && stageState.showAllRanks) {
      rankingSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (resolved.effectivePhase === "results" && !stageState.showAllRanks) {
      stageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [resolved.effectivePhase, stageState.showAllRanks]);

  const FullscreenIcon = fullscreen ? Minimize : Expand;
  const show = stageState.show;

  return (
    <div
      ref={stageRef}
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

      <main className={styles.screen} data-wide={resolved.effectivePhase === "results"}>
        <div className={styles.screenContent}>
          <p className={styles.event}>
            <img
              src="/images/logo-bps.svg"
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
                <div className={styles.podium}>
                  {show.podium
                    .filter((participant) => participant.rank === resolved.activeRank)
                    .map((participant) => (
                      <StageCard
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
                Hasil <em>Voting</em>
              </h1>
              {show.votingOpen && (
                <p className={styles.provisional}>
                  Hasil sementara · Voting masih dibuka
                </p>
              )}
              <div className={styles.podium}>
                {show.podium.map((participant) => (
                  <StageCard
                    key={participant.participantId}
                    participant={participant}
                  />
                ))}
              </div>

              {stageState.showAllRanks && (
                <section
                  ref={rankingSectionRef}
                  className={styles.rankingList}
                  id="stage-rankings"
                  aria-label="Semua peringkat"
                >
                  <ul>
                    {show.rankings.map((participant) => (
                      <li key={participant.participantId}>
                        <strong>#{participant.rank}</strong>
                        <span>
                          {participant.name}
                          {participant.isTied && <small>Seri</small>}
                        </span>
                        <span className="tabular-nums">
                          {scoreFormat.format(participant.weightedTotalScore)}
                        </span>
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
