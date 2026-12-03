"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  RefreshCw,
  Download,
  Users,
  Vote,
  Heart,
  Radio,
  AlertTriangle,
  ChevronDown,
  ArrowUpRight,
  MonitorPlay,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import type { LeaderboardPayload } from "@/lib/leaderboard-data";
import { WinnerPodium } from "./WinnerPodium";

const scoreFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function LeaderboardClient() {
  const { showToast } = useToast();
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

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

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-hairline bg-[radial-gradient(ellipse_at_top_right,#f3eed7,#e6eadb_70%)] p-5 text-ink sm:p-6">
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
            <span className="text-xs font-medium">Total Penilaian Masuk</span>
            <Heart className="h-4 w-4" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--text-primary)]">
            {data.summary.totalVotes}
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

      {topThree.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-hairline bg-[radial-gradient(ellipse_at_50%_0%,#fffaf0,#edf1e4_85%)] px-3 pb-4 pt-5 text-center sm:px-6">
          <h2 className="section-title">Podium 3 Besar</h2>
          <WinnerPodium standings={topThree} />
        </section>
      )}

      {hasPureTies && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-gold/30 bg-gold-soft p-4 text-sm text-gold">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          Peserta dengan hasil penilaian setara berbagi peringkat.
        </p>
      )}

      <Card className="overflow-hidden">
        <h2 className="section-title px-4 py-4 sm:px-5">Rincian peringkat</h2>
        {data.rankings.length > 0 ? (
          <ul className="divide-y divide-hairline border-t border-hairline">
            {data.rankings.map((row) => (
              <li key={row.participantId}>
                <details className="group">
                  <summary className="grid cursor-pointer list-none grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[3rem_minmax(0,1fr)_8rem] sm:px-5">
                    <span className="tabular-nums text-sm font-semibold text-action">{row.hasVotes ? `#${row.rank}` : "—"}</span>
                    <div>
                      <p className="text-sm font-semibold [overflow-wrap:anywhere]">
                        {row.name} {row.isTied && <Badge variant="gold">Seri</Badge>}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        No. {row.orderNo}{row.category && ` · ${row.category}`}
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <span className="tabular-nums text-right text-sm font-semibold">
                        {row.hasVotes ? scoreFormat.format(row.weightedTotalScore) : "—"}
                        <span className="mt-0.5 block text-xs font-normal text-muted">{row.totalVoters} penilai</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted group-open:rotate-180" aria-hidden="true" />
                    </div>
                  </summary>
                  <dl className="grid gap-2 border-t border-hairline bg-canvas px-5 py-3 text-sm">
                    {data.criteria.map((criterion) => (
                      <div key={criterion.id} className="flex items-start justify-between gap-4">
                        <dt className="text-muted">{criterion.name} ({Math.round(criterion.normalizedWeight * 100)}%)</dt>
                        <dd className="tabular-nums font-semibold">{row.criterionTotals[criterion.id] ?? 0}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 pb-6 text-sm text-muted">Belum ada peserta aktif.</p>
        )}
      </Card>
    </div>
  );
}
