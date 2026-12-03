"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, ArrowDown, ChevronRight, Expand, LoaderCircle, Minimize,
  Play, RotateCcw, Sparkle, Timer, Trophy,
} from "lucide-react";
import { ParticipantAvatar } from "@/components/voter/ParticipantAvatar";
import type { LeaderboardPayload } from "@/lib/leaderboard-data";
import type { ParticipantRanking } from "@/lib/scoring";
import styles from "./LeaderboardStage.module.css";

const countdownOptions = [
  { seconds: 5, label: "5 detik" },
  { seconds: 10, label: "10 detik" },
  { seconds: 15, label: "15 detik" },
  { seconds: 0, label: "Tanpa countdown" },
];
const revealDuration = 2600;
const scoreFormat = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Show = {
  rankings: ParticipantRanking[];
  podium: ParticipantRanking[];
  revealRanks: number[];
  votingOpen: boolean;
};

type Phase =
  | { name: "waiting" }
  | { name: "countdown"; show: Show; endsAt: number }
  | { name: "reveal"; show: Show; index: number }
  | { name: "results"; show: Show };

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
          Peringkat {participant.rank}{participant.isTied && " • Seri"}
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

export function LeaderboardStage({ eventName }: { eventName: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [seconds, setSeconds] = useState(10);
  const [phase, setPhase] = useState<Phase>({ name: "waiting" });
  const [remaining, setRemaining] = useState(10);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fullscreenMessage, setFullscreenMessage] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [allRanks, setAllRanks] = useState(false);

  useEffect(() => {
    function syncFullscreen() {
      setFullscreen(document.fullscreenElement === stageRef.current);
    }
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  useEffect(() => {
    if (phase.name === "countdown") {
      function tick(endsAt: number, show: Show) {
        const left = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000));
        setRemaining(left);
        if (left === 0) setPhase({ name: "reveal", show, index: 0 });
      }
      const timer = window.setInterval(() => tick(phase.endsAt, phase.show), 80);
      return () => window.clearInterval(timer);
    }

    if (phase.name === "reveal") {
      const timer = window.setTimeout(() => {
        setPhase(phase.index + 1 < phase.show.revealRanks.length
          ? { ...phase, index: phase.index + 1 }
          : { name: "results", show: phase.show });
      }, revealDuration);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  useEffect(() => {
    if (phase.name !== "waiting") headingRef.current?.focus({ preventScroll: true });
  }, [phase]);

  async function start() {
    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch("/api/operator/leaderboard", {
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status === 401) {
        setMessage("Sesi operator berakhir. Masuk kembali untuk membuka hasil.");
        return;
      }
      if (!response.ok) throw new Error("Gagal memuat hasil.");

      const data: LeaderboardPayload = await response.json();
      const rankings = data.rankings.filter((participant) => participant.hasVotes);
      if (rankings.length === 0) {
        setMessage("Belum ada poin masuk. Peringkat bisa ditampilkan setelah peserta mendapat poin.");
        return;
      }

      const podium = rankings.filter((participant) => participant.rank <= 3);
      const revealRanks = Array.from(new Set(podium.map((participant) => participant.rank))).reverse();
      const show: Show = { rankings, podium, revealRanks, votingOpen: data.summary.votingOpen };

      if (seconds === 0) {
        setPhase({ name: "results", show });
      } else {
        setRemaining(seconds);
        setPhase({ name: "countdown", show, endsAt: performance.now() + seconds * 1000 });
      }
    } catch {
      setMessage("Hasil gagal dimuat. Periksa koneksi dan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setPhase({ name: "waiting" });
    setAllRanks(false);
    setMessage(null);
    stageRef.current?.scrollTo({ top: 0 });
  }

  async function toggleFullscreen() {
    setFullscreenMessage(null);
    try {
      if (document.fullscreenElement === stageRef.current) {
        await document.exitFullscreen();
      } else {
        await stageRef.current?.requestFullscreen();
      }
    } catch {
      setFullscreenMessage("Layar penuh tidak tersedia di browser ini.");
    }
  }

  const activeRank = phase.name === "reveal" ? phase.show.revealRanks[phase.index] : null;
  const revealsInProgress = phase.name === "countdown" || phase.name === "reveal";
  const FullscreenIcon = fullscreen ? Minimize : Expand;

  return (
    <div ref={stageRef} className={styles.stage} data-phase={phase.name}>
      <header className={styles.topbar}>
        <Link href="/operator/leaderboard" className={styles.control}>
          <ArrowLeft className="size-4" aria-hidden="true" /> <span>Kembali ke rekap</span>
        </Link>
        <button type="button" className={styles.control} onClick={toggleFullscreen}>
          <FullscreenIcon className="size-4" aria-hidden="true" />
          <span>{fullscreen ? "Keluar layar penuh" : "Layar penuh"}</span>
        </button>
      </header>

      <main className={styles.screen} data-wide={phase.name === "results"}>
        <div className={styles.screenContent}>
          <p className={styles.event}>
            <Sparkle className="size-4 shrink-0" aria-hidden="true" />
            {eventName}
          </p>

          {phase.name === "waiting" && (
            <div className={styles.opener}>
              <h1 className="font-editorial">Panggung<br /><em>Pengumuman</em></h1>
              <p>Hasil akan ditampilkan saat panitia memulai pengumuman.</p>
            </div>
          )}

          {phase.name === "countdown" && (
            <div className={styles.countdown}>
              <h1 className={styles.label} ref={headingRef} tabIndex={-1}>Pengumuman dimulai dalam</h1>
              <div className={styles.clock} role="timer" aria-label={`${remaining} detik`}>
                <span key={remaining} className="font-editorial">{remaining}</span>
              </div>
            </div>
          )}

          {phase.name === "reveal" && activeRank !== null && (
            <div className={styles.reveal} key={activeRank}>
              <h1 className="font-editorial" ref={headingRef} tabIndex={-1}>Peringkat <em>{activeRank}</em></h1>
              {phase.show.votingOpen && <p className={styles.provisional}>Hasil sementara · Voting masih dibuka</p>}
              <div className={styles.podium}>
                {phase.show.podium.filter((participant) => participant.rank === activeRank).map((participant) => (
                  <StageCard key={participant.participantId} participant={participant} />
                ))}
              </div>
            </div>
          )}

          {phase.name === "results" && (
            <div className={styles.results}>
              <h1 className="font-editorial" ref={headingRef} tabIndex={-1}>Hasil <em>Voting</em></h1>
              {phase.show.votingOpen && <p className={styles.provisional}>Hasil sementara · Voting masih dibuka</p>}
              <div className={styles.podium}>
                {phase.show.podium.map((participant) => (
                  <StageCard key={participant.participantId} participant={participant} />
                ))}
              </div>
              <button
                type="button"
                className={styles.control}
                aria-expanded={allRanks}
                aria-controls="stage-rankings"
                onClick={() => setAllRanks(!allRanks)}
              >
                {allRanks ? "Tutup daftar peringkat" : "Lihat semua peringkat"}
                <ArrowDown className={`size-4 ${allRanks ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
              <section className={styles.rankingList} id="stage-rankings" hidden={!allRanks} aria-label="Semua peringkat">
                <ul>
                  {phase.show.rankings.map((participant) => (
                    <li key={participant.participantId}>
                      <strong>#{participant.rank}</strong>
                      <span>{participant.name}{participant.isTied && <small>Seri</small>}</span>
                      <span className="tabular-nums">{scoreFormat.format(participant.weightedTotalScore)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>
      </main>

      <footer className={styles.footer}>
        {(message || fullscreenMessage) && <p className={styles.feedback} role="alert">{message || fullscreenMessage}</p>}
        {phase.name === "waiting" ? (
          <div className={styles.waitControls}>
            <fieldset className={styles.options} disabled={loading}>
              <legend><Timer className="size-3.5" aria-hidden="true" /> Countdown</legend>
              {countdownOptions.map((option) => (
                <label key={option.seconds}>
                  <input
                    type="radio"
                    name="countdown-duration"
                    checked={seconds === option.seconds}
                    onChange={() => setSeconds(option.seconds)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </fieldset>
            <button type="button" className={styles.primary} onClick={start} disabled={loading}>
              {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
              {loading ? "Memuat hasil…" : seconds === 0 ? "Tampilkan hasil" : "Mulai countdown"}
            </button>
          </div>
        ) : (
          <div className={styles.showControls}>
            <button type="button" className={styles.control} onClick={reset}>
              <RotateCcw className="size-4" aria-hidden="true" />
              {revealsInProgress ? "Batalkan" : "Ulangi pengumuman"}
            </button>
            {revealsInProgress && (
              <button type="button" className={styles.control} onClick={() => setPhase({ name: "results", show: phase.show })}>
                Tampilkan hasil <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </footer>
    </div>
  );
}
