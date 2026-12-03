"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  ListOrdered,
  MonitorPlay,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Timer,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  COUNTDOWN_PRESETS,
  REVEAL_DURATION_PRESETS,
  resolveEffectiveStage,
  STAGE_CHANNEL_NAME,
  type StageStateResponse,
} from "@/lib/stage-types";

const POLL_INTERVAL_MS = 1500;
const scoreFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

interface LeaderboardControlClientProps {
  eventName: string;
  initialState: StageStateResponse;
  initialVotedCount: number;
  initialVotingOpen: boolean;
}

export function LeaderboardControlClient({
  eventName,
  initialState,
  initialVotedCount,
  initialVotingOpen,
}: LeaderboardControlClientProps) {
  const offsetRef = useRef<number>(initialState.serverNow - Date.now());
  const latestVersionRef = useRef<number>(initialState.version);
  const latestUpdatedAtRef = useRef<string>(initialState.updatedAt);

  const [stageState, setStageState] = useState<StageStateResponse>(initialState);
  const [nowMs, setNowMs] = useState<number>(() => Date.now() + offsetRef.current);
  const [countdownInput, setCountdownInput] = useState<number>(initialState.countdownSeconds);
  const [revealDurationMs, setRevealDurationMs] = useState<number>(initialState.revealDurationMs);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(
    null
  );

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const broadcastState = useCallback((nextState: StageStateResponse) => {
    if (typeof BroadcastChannel === "undefined") return;
    try {
      const channel = new BroadcastChannel(STAGE_CHANNEL_NAME);
      channel.postMessage(nextState);
      channel.close();
    } catch {
      // Ignore BroadcastChannel unavailability
    }
  }, []);

  const applyServerState = useCallback((incoming: StageStateResponse) => {
    offsetRef.current = incoming.serverNow - Date.now();
    setNowMs(Date.now() + offsetRef.current);

    if (
      incoming.version !== latestVersionRef.current ||
      incoming.updatedAt !== latestUpdatedAtRef.current
    ) {
      latestVersionRef.current = incoming.version;
      latestUpdatedAtRef.current = incoming.updatedAt;
      setStageState(incoming);
      setCountdownInput(incoming.countdownSeconds);
      setRevealDurationMs(incoming.revealDurationMs);
    }
  }, []);

  // Poll stage state so control monitor reflects server changes automatically
  useEffect(() => {
    let active = true;

    async function poll() {
      try {
        const response = await fetch("/api/operator/stage", {
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        if (!active || !response.ok) return;
        const data = (await response.json()) as StageStateResponse;
        if (active && typeof data.version === "number") {
          applyServerState(data);
        }
      } catch {
        // Ignore transient errors
      }
    }

    const timer = window.setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [applyServerState]);

  const resolved = resolveEffectiveStage(stageState, nowMs);
  const isTimedPhase =
    resolved.effectivePhase === "countdown" || resolved.effectivePhase === "reveal";

  useEffect(() => {
    if (!isTimedPhase) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now() + offsetRef.current);
    }, 80);
    return () => window.clearInterval(timer);
  }, [isTimedPhase]);

  async function sendStageCommand(
    actionKey: string,
    body: Record<string, unknown>,
    successMessage?: string
  ) {
    setBusyAction(actionKey);
    setFeedback(null);

    try {
      const response = await fetch("/api/operator/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const payload = (await response.json()) as StageStateResponse & { error?: string };
      if (!response.ok) {
        setFeedback({
          type: "error",
          text: payload.error || "Gagal memperbarui layar panggung.",
        });
        return;
      }

      applyServerState(payload);
      broadcastState(payload);
      if (successMessage) {
        setFeedback({ type: "success", text: successMessage });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Koneksi gagal saat mengirim perintah ke panggung.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  function handleSelectCountdown(seconds: number) {
    const safeSeconds = Math.max(0, Math.min(120, Math.round(seconds)));
    setCountdownInput(safeSeconds);
    void sendStageCommand("set_config", {
      action: "set_config",
      countdownSeconds: safeSeconds,
      revealDurationMs,
    });
  }

  function handleSelectRevealDuration(ms: number) {
    setRevealDurationMs(ms);
    void sendStageCommand("set_config", {
      action: "set_config",
      countdownSeconds: countdownInput,
      revealDurationMs: ms,
    });
  }

  const displayPath = "/operator/leaderboard/present";
  const displayUrl = origin ? `${origin}${displayPath}` : displayPath;

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(displayUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({
        type: "error",
        text: "Gagal menyalin URL ke clipboard. Silakan salin secara manual.",
      });
    }
  }

  const isBusy = busyAction !== null;
  const activeVotingOpen = stageState.show ? stageState.show.votingOpen : initialVotingOpen;

  function renderPhaseBadge() {
    switch (resolved.effectivePhase) {
      case "waiting":
        return <Badge variant="neutral">LAYAR TUNGGU</Badge>;
      case "countdown":
        return <Badge variant="gold">COUNTDOWN · {resolved.remainingSeconds} DETIK</Badge>;
      case "reveal":
        return (
          <Badge variant="gold">
            REVEAL · PERINGKAT #{resolved.activeRank ?? "-"}
          </Badge>
        );
      case "results":
        return <Badge variant="success">HASIL PODIUM DITAMPILKAN</Badge>;
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/operator/leaderboard"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-action hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Rekap Peringkat
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Kontrol Panggung Pengumuman
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--text-secondary)]">
            Atur detik countdown, waktu reveal juara, dan kendalikan tayangan dari sini agar
            layar proyektor tetap bersih tanpa tombol pengaturan.
          </p>
        </div>

        <ButtonLink
          href={displayPath}
          target="_blank"
          rel="noopener noreferrer"
          variant="primary"
          size="md"
        >
          <MonitorPlay className="h-4 w-4" />
          Buka Layar Tampilan
          <ExternalLink className="h-3.5 w-3.5" />
        </ButtonLink>
      </div>

      {/* Projector Display URL Card */}
      <Card className="bg-[var(--bg-subtle)]/45 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-action">
              URL Layar Tampilan (Bersih · Khusus Proyektor / LED)
            </p>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Buka tautan ini di layar proyektor atau jendela browser terpisah. Tekan tombol{" "}
              <kbd className="rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
                F
              </kbd>{" "}
              atau klik ganda layar untuk mode layar penuh. Pilih <strong>Aktifkan suara</strong> di layar tayang untuk memutar musik dan efek pengumuman.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="block max-w-full truncate rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]">
                {displayUrl}
              </code>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="secondary" size="md" onClick={handleCopyUrl}>
              {copied ? <Check className="h-4 w-4 text-[var(--status-success)]" /> : <Copy className="h-4 w-4" />}
              {copied ? "URL Tersalin" : "Salin URL Layar"}
            </Button>
            <ButtonLink
              href={displayPath}
              target="_blank"
              rel="noopener noreferrer"
              variant="gold"
              size="md"
            >
              <ExternalLink className="h-4 w-4" />
              Buka di Tab Baru
            </ButtonLink>
          </div>
        </div>
      </Card>

      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "error"
              ? "border-[var(--status-danger)]/35 bg-[var(--status-danger-soft)] text-[var(--status-danger)]"
              : "border-[var(--status-success)]/35 bg-[var(--status-success-soft)] text-[var(--status-success)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Main Grid: Controls (left) + Live Monitor (right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <Card className="space-y-6 p-5 sm:p-6 lg:col-span-7">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
              <Timer className="h-4 w-4 text-action" />
              Pengaturan Waktu & Tayangan
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Perubahan detik countdown & jeda reveal tersimpan otomatis untuk tayangan berikutnya.
            </p>
          </div>

          {/* Countdown Duration */}
          <div className="space-y-2.5">
            <label className="block text-sm font-semibold text-[var(--text-primary)]">
              Durasi Countdown
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {COUNTDOWN_PRESETS.map((preset) => {
                const selected = countdownInput === preset.seconds;
                return (
                  <button
                    key={preset.seconds}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSelectCountdown(preset.seconds)}
                    className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-[var(--action-primary)] bg-[var(--runway-sage)] text-[var(--text-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label
                htmlFor="custom-countdown"
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                Atau atur detik manual (0–120):
              </label>
              <input
                id="custom-countdown"
                type="number"
                min={0}
                max={120}
                value={countdownInput}
                onChange={(event) => {
                  const parsed = Number.parseInt(event.target.value, 10);
                  setCountdownInput(Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(120, parsed)));
                }}
                onBlur={() => {
                  if (countdownInput !== stageState.countdownSeconds) {
                    handleSelectCountdown(countdownInput);
                  }
                }}
                className="h-9 w-24 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm font-semibold text-[var(--text-primary)] tabular-nums"
              />
              <span className="text-xs text-[var(--text-secondary)]">detik</span>
            </div>
          </div>

          {/* Reveal Duration */}
          <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-5">
            <label className="block text-sm font-semibold text-[var(--text-primary)]">
              Jeda Per Peringkat Saat Reveal (Juara 3 → 2 → 1)
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {REVEAL_DURATION_PRESETS.map((preset) => {
                const selected = revealDurationMs === preset.ms;
                return (
                  <button
                    key={preset.ms}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSelectRevealDuration(preset.ms)}
                    className={`min-h-10 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-[var(--action-primary)] bg-[var(--runway-sage)] text-[var(--text-primary)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stage Playback Controls */}
          <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Kendali Tayangan Layar
            </p>

            {resolved.effectivePhase === "waiting" && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  loading={busyAction === "start"}
                  disabled={isBusy || initialVotedCount === 0}
                  onClick={() =>
                    void sendStageCommand(
                      "start",
                      {
                        action: "start",
                        countdownSeconds: countdownInput,
                        revealDurationMs,
                      },
                      countdownInput === 0
                        ? "Hasil podium langsung ditampilkan di layar."
                        : `Countdown ${countdownInput} detik dimulai di layar.`
                    )
                  }
                >
                  <Play className="h-4 w-4" />
                  {countdownInput === 0
                    ? "Tampilkan Hasil Langsung"
                    : `Mulai Countdown (${countdownInput} detik)`}
                </Button>

                {initialVotedCount === 0 && (
                  <p className="text-xs text-[var(--status-danger)]">
                    Panggung dapat dimulai setelah ada suara masuk.
                  </p>
                )}
              </div>
            )}

            {(resolved.effectivePhase === "countdown" ||
              resolved.effectivePhase === "reveal") && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  loading={busyAction === "show_results"}
                  disabled={isBusy}
                  onClick={() =>
                    void sendStageCommand(
                      "show_results",
                      { action: "show_results" },
                      "Layar langsung diarahkan ke hasil podium."
                    )
                  }
                >
                  Lewati ke Hasil Podium
                  <ChevronRight className="h-4 w-4" />
                </Button>

                <Button
                  variant="danger"
                  size="lg"
                  loading={busyAction === "reset"}
                  disabled={isBusy}
                  onClick={() =>
                    void sendStageCommand(
                      "reset",
                      { action: "reset" },
                      "Tayangan dibatalkan. Layar kembali ke layar tunggu."
                    )
                  }
                >
                  <RotateCcw className="h-4 w-4" />
                  Batalkan Tayangan
                </Button>
              </div>
            )}

            {resolved.effectivePhase === "results" && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant={stageState.showAllRanks ? "secondary" : "primary"}
                  size="md"
                  loading={busyAction === "toggle_all_ranks"}
                  disabled={isBusy}
                  onClick={() =>
                    void sendStageCommand(
                      "toggle_all_ranks",
                      {
                        action: "toggle_all_ranks",
                        showAllRanks: !stageState.showAllRanks,
                      },
                      stageState.showAllRanks
                        ? "Daftar peringkat (#4+) disembunyikan dari layar."
                        : "Daftar peringkat (#4+) kini ditampilkan di layar."
                    )
                  }
                >
                  <ListOrdered className="h-4 w-4" />
                  {stageState.showAllRanks
                    ? "Sembunyikan Daftar #4+"
                    : "Tampilkan Daftar #4+"}
                </Button>

                <Button
                  variant="secondary"
                  size="md"
                  loading={busyAction === "refresh_results"}
                  disabled={isBusy}
                  onClick={() =>
                    void sendStageCommand(
                      "refresh_results",
                      { action: "refresh_results" },
                      "Hasil terbaru ditampilkan di layar."
                    )
                  }
                >
                  <RefreshCw className="h-4 w-4" />
                  Perbarui hasil penilaian
                </Button>

                <Button
                  variant="danger"
                  size="md"
                  loading={busyAction === "reset"}
                  disabled={isBusy}
                  onClick={() =>
                    void sendStageCommand(
                      "reset",
                      { action: "reset" },
                      "Layar direset kembali ke layar tunggu."
                    )
                  }
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset ke Layar Tunggu
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Live Stage Status Monitor */}
        <Card className="flex flex-col justify-between space-y-5 p-5 sm:p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                <Radio className="h-4 w-4 text-action" />
                Status Layar Saat Ini
              </h2>
              {renderPhaseBadge()}
            </div>

            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-4 text-sm">
              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Acara</dt>
                  <dd className="font-semibold text-[var(--text-primary)] text-right">
                    {eventName}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Setelan Countdown</dt>
                  <dd className="font-semibold text-[var(--text-primary)] tabular-nums">
                    {stageState.countdownSeconds === 0
                      ? "Tanpa countdown"
                      : `${stageState.countdownSeconds} detik`}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Jeda Reveal</dt>
                  <dd className="font-semibold text-[var(--text-primary)] tabular-nums">
                    {(stageState.revealDurationMs / 1000).toFixed(1).replace(".", ",")} detik
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Daftar Peringkat (#4+)</dt>
                  <dd className="font-semibold text-[var(--text-primary)]">
                    {stageState.showAllRanks ? "Ditampilkan" : "Disembunyikan"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--text-secondary)]">Status Voting</dt>
                  <dd>
                    <Badge variant={activeVotingOpen ? "danger" : "success"}>
                      {activeVotingOpen ? "Masih Dibuka (Sementara)" : "Ditutup (Final)"}
                    </Badge>
                  </dd>
                </div>
              </dl>
            </div>

            {stageState.show ? (
              <div className="space-y-2.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-action">
                  <Trophy className="h-3.5 w-3.5" />
                  Preview Podium Yang Tayang ({stageState.show.podium.length})
                </p>
                <ul className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  {stageState.show.podium.map((participant) => (
                    <li
                      key={participant.participantId}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-action">#{participant.rank}</span>{" "}
                        <span className="font-semibold text-[var(--text-primary)]">
                          {participant.name}
                        </span>
                        {participant.isTied && (
                          <span className="ml-1.5 text-[11px] text-[var(--text-secondary)]">
                            (Seri)
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-bold text-[var(--text-primary)] tabular-nums">
                        {scoreFormat.format(participant.weightedTotalScore)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--border-hairline)] px-4 py-6 text-center text-xs text-[var(--text-secondary)]">
                Layar panggung sedang menampilkan pembuka tunggu. Klik{" "}
                <strong>Mulai Countdown</strong> untuk mengaktifkan pengumuman podium.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
