"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  RefreshCw,
  Download,
  Copy,
  Check,
  Award,
  Users,
  Vote,
  Coins,
  Radio,
  AlertTriangle,
  Info,
  ArrowUpRight,
  MonitorPlay,
  ChevronDown,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { ParticipantAvatar } from "@/components/voter/ParticipantAvatar";
import type { LeaderboardPayload } from "@/lib/leaderboard-data";

export function LeaderboardClient() {
  const { showToast } = useToast();
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const fetchLeaderboard = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch("/api/operator/leaderboard", { cache: "no-store" });
        if (!res.ok) throw new Error("Gagal memuat leaderboard");
        const json: LeaderboardPayload = await res.json();
        setData(json);
      } catch {
        if (!silent) {
          showToast("Gagal memuat data peringkat.", "error");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    fetchLeaderboard(false);
  }, [fetchLeaderboard]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      fetchLeaderboard(true);
    }, 10_000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchLeaderboard]);

  async function copyPublicLink() {
    const url = window.location.origin;
    await navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    showToast("Link voting penonton disalin.", "success");
    setTimeout(() => setCopiedUrl(false), 2000);
  }

  function handleExportCsv() {
    window.location.href = "/api/operator/leaderboard/export";
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[var(--text-secondary)]">
          Tidak dapat memuat klasemen peringkat.
        </p>
        <Button className="mt-4" onClick={() => fetchLeaderboard(false)}>
          Coba Lagi
        </Button>
      </Card>
    );
  }

  const hasVotes = data.summary.totalPointsDistributed > 0;
  const topThree = data.rankings.filter((r) => r.hasVotes && r.rank <= 3);
  const hasPureTies = data.rankings.some((r) => r.isTied);
  const updatedTimeText = new Date(data.generatedAt).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Makassar",
  });

  return (
    <div className="space-y-6">
      {/* Page Header & Toolbar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="editorial-label text-gold">
            Rekap Voting
          </p>
          <h1 className="page-title mt-2">
            Klasemen peserta
          </h1>
          <p className="mt-2 text-xs text-muted">
            Diperbarui pukul <span className="tabular-nums font-semibold">{updatedTimeText} WITA</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--accent-gold)]"
            />
            <span>Otomatis tiap 10 dtk</span>
          </label>

          <Button
            variant="secondary"
            size="md"
            onClick={() => fetchLeaderboard(false)}
            loading={refreshing}
          >
            <RefreshCw className="h-4 w-4" />
            Muat ulang
          </Button>

          <Button
            size="md"
            onClick={handleExportCsv}
            disabled={data.rankings.length === 0}
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </Button>
        </div>
      </div>

      <section className="relative isolate flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-hairline bg-sage p-5 text-ink before:absolute before:inset-0 before:-z-10 before:bg-[linear-gradient(90deg,#e6eadb_25%,#e6eadbf0_65%,#e6eadb60),url('/images/rona-runway.webp')] before:bg-cover before:bg-[center_36%] sm:p-6">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-action/20 bg-surface/75 text-action sm:size-12">
            <MonitorPlay className="size-5" />
          </span>
          <div>
            <h2 className="section-title">Panggung pengumuman</h2>
            <p className="mt-1 max-w-[46ch] text-xs leading-relaxed text-muted sm:text-sm">
              Kendalikan detik countdown dan reveal dari Kontrol Panggung, sementara URL Layar
              Tampilan tetap bersih untuk proyektor.
            </p>
          </div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <Link
            href="/operator/leaderboard/control"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-action px-4 text-sm font-bold text-white hover:bg-[var(--action-primary-hover)]"
          >
            Buka Kontrol Panggung
          </Link>
          <Link
            href="/operator/leaderboard/present"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-hairline bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface/80"
          >
            Buka Layar Tampilan <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <div className="animate-fade-up grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Peserta Aktif</span>
            <Users className="h-4 w-4" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {data.summary.totalParticipants}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Penonton Unik (Voters)</span>
            <Vote className="h-4 w-4" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {data.summary.totalUniqueVoters}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Total Poin Masuk</span>
            <Coins className="h-4 w-4" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {data.summary.totalPointsDistributed}
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span className="text-xs font-medium">Status Sesi</span>
            <Radio className="h-4 w-4" />
          </div>
          <div className="mt-2.5">
            <Badge variant={data.summary.votingOpen ? "success" : "danger"}>
              {data.summary.votingOpen ? "VOTING DIBUKA" : "VOTING DITUTUP"}
            </Badge>
          </div>
        </Card>
      </div>

      {/* Top 3 Highlight Strip */}
      {topThree.length > 0 && (
        <section aria-label="Podium sementara" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {topThree.map((item) => {
            const isFirst = item.rank === 1;
            return (
              <Card
                key={item.participantId}
                className={`card-interactive p-4 sm:p-5 ${
                  isFirst
                    ? "border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/50"
                    : "bg-[var(--bg-surface)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge variant={isFirst ? "gold" : "neutral"}>
                      <Award className="h-3 w-3" />
                      Peringkat #{item.rank}
                    </Badge>
                    {item.isTied && (
                      <Badge variant="danger" className="font-bold tracking-wider">
                        SERI
                      </Badge>
                    )}
                  </div>
                  <span className="tabular-nums text-xs font-medium text-[var(--text-secondary)]">
                    No. #{String(item.orderNo).padStart(2, "0")}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <ParticipantAvatar name={item.name} photoUrl={item.photoUrl} sizeClass="h-14 w-12" roundedClass="rounded-lg" editorial />
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold leading-tight tracking-tight">{item.name}</h2>
                    {item.category && <p className="text-xs text-muted [overflow-wrap:anywhere]">{item.category}</p>}
                  </div>
                </div>

                <div className="mt-4 flex items-baseline justify-between border-t border-[var(--border-hairline)] pt-3">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                      Skor Akhir (Berbobot)
                    </span>
                    <p className="tabular-nums text-2xl font-bold text-[var(--text-primary)]">
                      {item.weightedTotalScore.toFixed(2)}
                    </p>
                    <p className="tabular-nums text-[11px] text-[var(--text-secondary)]">
                      Poin mentah: {item.totalRawPoints} poin
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                      Penilai
                    </span>
                    <p className="tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                      {item.totalVoters}
                    </p>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      )}

      {/* Point Budget Parameter Info Bar & Tie Notice */}
      {data.rankings.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
            <Info className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
            <span className="tabular-nums">
              Sistem Dompet Poin • Modal:{" "}
              <strong className="text-[var(--text-primary)]">
                {data.scoringMeta.pointBudget} Poin/Penonton
              </strong>{" "}
              • Maks:{" "}
              <strong className="text-[var(--text-primary)]">
                {data.scoringMeta.maxRating}/Aspek
              </strong>{" "}
              • Total Poin Masuk:{" "}
              <strong className="text-[var(--text-primary)]">
                {data.scoringMeta.totalPointsDistributed}
              </strong>
            </span>
          </div>

          {hasPureTies && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-[var(--status-danger)]/30 bg-[var(--status-danger-soft)] px-4 py-3 text-sm text-[var(--status-danger)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Terdapat Peringkat Seri Murni</p>
                <p className="mt-0.5 text-xs opacity-90">
                  Dua peserta atau lebih memiliki skor berbobot dan seluruh lapisan tie-breaker yang identik. Keputusan pemenang pada peringkat bertanda <strong>SERI</strong> perlu diputuskan oleh panitia/dewan juri.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty State or Full Table */}
      {data.rankings.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-lg font-semibold tracking-tight">
            Belum Ada Peserta Aktif
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Tambahkan peserta aktif di menu Peserta untuk melihat daftar peringkat.
          </p>
        </Card>
      ) : !hasVotes ? (
        <Card className="p-10 text-center">
          <p className="text-lg font-semibold tracking-tight">
            Belum Ada Poin Penonton yang Masuk
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Pastikan sesi voting sudah dibuka di menu Pengaturan, lalu bagikan tautan voting kepada penonton.
          </p>
          <Button variant="secondary" className="mt-5" onClick={copyPublicLink}>
            {copiedUrl ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedUrl ? "Link Tersalin" : "Salin Link Voting"}
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-4 sm:px-5">
            <h2 className="section-title">Rincian peringkat</h2>
            <span className="text-right text-xs text-muted">{data.rankings.length} peserta aktif</span>
          </div>
          <div className="divide-y divide-hairline border-t border-hairline md:hidden">
            {data.rankings.map((row) => (
              <details key={row.participantId} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-2.5 p-3 outline-offset-[-3px] [&::-webkit-details-marker]:hidden">
                  <ParticipantAvatar name={row.name} photoUrl={row.photoUrl} sizeClass="h-11 w-9" roundedClass="rounded-md" editorial />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted">{row.hasVotes ? `#${row.rank} ${row.isTied ? "· Seri" : ""}` : "Belum ada poin"} · No. {row.orderNo}</p>
                    <p className="text-sm font-bold [overflow-wrap:anywhere]">{row.name}</p>
                  </div>
                  <strong className="tabular-nums text-sm text-action">{row.hasVotes ? row.weightedTotalScore.toFixed(2) : "—"}</strong>
                  <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <dl className="grid gap-2 border-t border-hairline bg-canvas px-4 py-3 text-xs">
                  {data.criteria.map((c) => (
                    <div key={c.id} className="flex items-baseline justify-between gap-2">
                      <dt className="text-muted">{c.name} ({Math.round(c.normalizedWeight * 100)}%)</dt>
                      <dd className="font-semibold">{row.criterionTotals[c.id] ?? 0}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-2"><dt>Penilai</dt><dd className="font-semibold">{row.totalVoters}</dd></div>
                  <div className="flex justify-between gap-2"><dt>Poin mentah</dt><dd className="font-semibold">{row.totalRawPoints}</dd></div>
                </dl>
              </details>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block" tabIndex={0} role="region" aria-label="Tabel rincian skor">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="px-4 py-3 text-center">Rank</th>
                  <th className="px-4 py-3">No.</th>
                  <th className="px-4 py-3">Peserta</th>
                  {data.criteria.map((c) => (
                    <th key={c.id} className="px-3 py-3 text-right">
                      <span className="block max-w-[130px] truncate">{c.name}</span>
                      <span className="tabular-nums text-[10px] font-normal text-[var(--text-secondary)]">
                        Bobot {Math.round(c.normalizedWeight * 100)}%
                      </span>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Penilai</th>
                  <th className="px-4 py-3 text-right">Poin Mentah</th>
                  <th className="px-4 py-3 text-right">Skor Akhir (Berbobot)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {data.rankings.map((row) => {
                  const rowHighlight = !row.hasVotes
                    ? "opacity-60"
                    : row.rank === 1
                      ? "bg-[var(--accent-gold-soft)]/45"
                      : row.rank <= 3
                        ? "bg-[var(--bg-canvas)]/70"
                        : "";

                  return (
                    <tr key={row.participantId} className={rowHighlight}>
                      <td className="tabular-nums px-4 py-3.5 text-center">
                        <div className="inline-flex flex-col items-center gap-1">
                          <Badge variant={row.hasVotes && row.rank === 1 ? "gold" : "neutral"}>
                            {row.hasVotes ? `#${row.rank}` : "—"}
                          </Badge>
                          {row.isTied && (
                            <Badge variant="danger" className="text-[10px] font-bold tracking-wider">
                              SERI
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 font-medium text-[var(--text-secondary)]">
                        #{String(row.orderNo).padStart(2, "0")}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <ParticipantAvatar
                            name={row.name}
                            photoUrl={row.photoUrl}
                            sizeClass="h-11 w-9"
                            roundedClass="rounded-lg"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {row.name}
                            </p>
                            {!row.hasVotes ? (
                              <p className="text-[11px] text-[var(--text-secondary)]">
                                Belum ada poin
                              </p>
                            ) : (
                              row.category && (
                                <p className="truncate text-xs text-[var(--text-secondary)]">
                                  {row.category}
                                </p>
                              )
                            )}
                          </div>
                        </div>
                      </td>
                      {data.criteria.map((c) => (
                        <td
                          key={c.id}
                          className="tabular-nums px-3 py-3.5 text-right text-[var(--text-secondary)]"
                        >
                          {row.criterionTotals[c.id] ?? 0}
                        </td>
                      ))}
                      <td className="tabular-nums px-4 py-3.5 text-right font-medium text-[var(--text-primary)]">
                        {row.totalVoters}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-right font-medium text-[var(--text-secondary)]">
                        {row.totalRawPoints}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-right">
                        <span className="block text-base font-bold text-[var(--text-primary)]">
                          {row.weightedTotalScore.toFixed(2)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
