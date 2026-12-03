"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  RefreshCw,
  Download,
  Crown,
  Medal,
  Users,
  Vote,
  Heart,
  Radio,
  AlertTriangle,
  ArrowUpRight,
  MonitorPlay,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import type { LeaderboardPayload } from "@/lib/leaderboard-data";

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
            <span className="text-xs font-medium">Total Suara Masuk</span>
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

      {/* Top 3 Connected Stepped Podium Shoutout */}
      {topThree.length > 0 && (
        <section
          aria-label="Podium 3 besar"
          className="rounded-2xl border border-hairline bg-[radial-gradient(ellipse_at_50%_0%,#fffaf0,#edf1e4_85%)] px-4 pb-6 pt-6 sm:px-6 sm:pt-8"
        >
          <div className="mb-7 text-center">
            <p className="editorial-label text-gold">Podium 3 Besar</p>
            <h2 className="section-title mt-1">Pemenang Teratas</h2>
          </div>

          <div className="mx-auto flex max-w-4xl flex-col gap-5 md:flex-row md:flex-wrap md:items-end md:justify-center md:gap-3.5">
            {topThree.map((item) => {
              const rankTier = item.rank <= 3 ? item.rank : 3;
              const isFirst = rankTier === 1;
              const RankIcon = isFirst ? Crown : Medal;
              const metaText = [item.category, item.outfitTitle]
                .filter(Boolean)
                .join(" • ");

              const orderClass =
                rankTier === 2
                  ? "md:order-1"
                  : rankTier === 1
                    ? "md:order-2 md:flex-[1.14] md:max-w-[19.5rem] md:z-10"
                    : "md:order-3";

              const medallionClass =
                rankTier === 1
                  ? "size-14 -mb-6 bg-[linear-gradient(145deg,#fbe8b2,#c99c3e)] text-[#4e3608] md:size-16 md:-mb-7"
                  : rankTier === 2
                    ? "size-12 -mb-5 bg-[linear-gradient(145deg,#f3f6f1,#b8c4b5)] text-[#26382b] md:size-13 md:-mb-6"
                    : "size-12 -mb-5 bg-[linear-gradient(145deg,#f7e6d5,#c69262)] text-[#522e11] md:size-13 md:-mb-6";

              const plaqueClass =
                rankTier === 1
                  ? "border-[#c59b49] bg-[linear-gradient(180deg,#fffef9_0%,#fcf6e6_100%)] md:min-h-[9rem]"
                  : "border-hairline bg-[#fffdf7] md:min-h-[8.25rem]";

              const pedestalClass =
                rankTier === 1
                  ? "border-[#c59b49] bg-[linear-gradient(180deg,#f8e8b8_0%,#dfc06f_58%,#cca44c_100%)] md:h-[8.75rem]"
                  : rankTier === 2
                    ? "border-[#9eab9c] bg-[linear-gradient(180deg,#eef2ec_0%,#d4ddd1_60%,#bcc8b8_100%)] md:h-[6.75rem]"
                    : "border-[#c2986e] bg-[linear-gradient(180deg,#f5e7d8_0%,#dfc2a4_60%,#c8a27d_100%)] md:h-[5.35rem]";

              return (
                <div
                  key={item.participantId}
                  className={`flex min-w-0 flex-1 flex-col items-center text-center md:min-w-[12rem] md:max-w-[19.5rem] ${orderClass}`}
                >
                  <div
                    className={`relative z-10 grid place-items-center rounded-full border-[3px] border-[#fffdf7] shadow-md ${medallionClass}`}
                    aria-hidden="true"
                  >
                    <RankIcon className={isFirst ? "size-6" : "size-5"} />
                  </div>

                  <div
                    className={`flex w-full flex-col items-center justify-center rounded-t-2xl border border-b-0 px-4 pb-3.5 pt-8 sm:px-5 ${plaqueClass}`}
                  >
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-[0.12em] ${
                          isFirst ? "text-[#785b2a]" : "text-muted"
                        }`}
                      >
                        Juara {item.rank} · No. #{String(item.orderNo).padStart(2, "0")}
                      </span>
                      {item.isTied && (
                        <Badge variant="danger" className="text-[10px] font-bold tracking-wider">
                          SERI
                        </Badge>
                      )}
                    </div>

                    <h3
                      title={item.name}
                      className={`font-editorial mt-1.5 line-clamp-2 font-semibold leading-tight tracking-tight text-ink ${
                        isFirst ? "text-2xl" : "text-xl"
                      }`}
                    >
                      {item.name}
                    </h3>

                    {metaText && (
                      <p
                        title={metaText}
                        className="mt-1 line-clamp-2 text-xs text-muted [overflow-wrap:anywhere]"
                      >
                        {metaText}
                      </p>
                    )}
                  </div>

                  <div
                    className={`flex w-full items-center justify-between gap-3 rounded-b-xl border px-4 py-3 shadow-[inset_0_2px_0_rgba(255,255,255,0.65)] md:flex-col md:justify-center md:gap-1 ${pedestalClass}`}
                  >
                    <span className="font-editorial text-2xl font-bold leading-none text-ink md:text-3xl">
                      {item.rank}
                    </span>
                    <div className="text-right md:text-center">
                      <span className="tabular-nums inline-flex items-baseline gap-1 rounded-full border border-black/10 bg-white/90 px-3 py-0.5 text-sm font-bold text-action">
                        {item.voteCount.toLocaleString("id-ID")}
                        <span className="text-[11px] font-semibold text-muted">suara</span>
                      </span>
</div>
                  </div>
                </div>
              );
            })}
          </div>
          <div
            className="mx-auto hidden h-2 max-w-4xl rounded-full bg-[linear-gradient(90deg,transparent,#b8c2ae_10%,#87987d_50%,#b8c2ae_90%,transparent)] md:block"
            aria-hidden="true"
          />
        </section>
      )}


      {hasPureTies && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-gold/30 bg-gold-soft p-4 text-sm text-gold">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          Peserta dengan jumlah suara yang sama berbagi peringkat.
        </p>
      )}

      <Card className="overflow-hidden">
        <h2 className="section-title px-4 py-4 sm:px-5">Rincian peringkat</h2>
        {data.rankings.length > 0 ? (
          <ul className="divide-y divide-hairline border-t border-hairline">
            {data.rankings.map((row) => (
              <li className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[3rem_minmax(0,1fr)_6rem] sm:px-5" key={row.participantId}>
                <span className="tabular-nums text-sm font-semibold text-action">{row.hasVotes ? `#${row.rank}` : "—"}</span>
                <div>
                  <p className="text-sm font-semibold [overflow-wrap:anywhere]">
                    {row.name} {row.isTied && <Badge variant="gold">Seri</Badge>}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    No. {row.orderNo}{row.category && ` · ${row.category}`}
                  </p>
                </div>
                <span className="tabular-nums text-right text-sm font-semibold">{row.voteCount.toLocaleString("id-ID")} suara</span>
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
