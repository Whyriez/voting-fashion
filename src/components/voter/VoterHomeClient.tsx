"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Check, Search, RefreshCw, Radio, Lock, Coins, Users } from "lucide-react";
import {
  ParticipantCard,
  type PublicParticipantSummary,
} from "@/components/voter/ParticipantCard";
import { ParticipantAvatar } from "@/components/voter/ParticipantAvatar";
import { WalletBar } from "@/components/voter/WalletBar";
import { ButtonLink } from "@/components/ui/Button";
import { RunwayMark } from "@/components/ui/RunwayMark";
import { useToast } from "@/components/ui/Toast";

interface InitPayload {
  event: {
    eventName: string;
    eventSubtitle: string;
    votingOpen: boolean;
    allowEditVote: boolean;
    maxRating: number;
    pointBudget: number;
  };
  registration: {
    canRegister: boolean;
    status: "open" | "closed" | "not_started" | "expired";
    message: string;
  };
  voter: {
    id: string;
    name: string;
    username: string;
    satkerName: string;
  } | null;
  wallet: {
    pointBudget: number;
    usedPoints: number;
    remainingPoints: number;
  } | null;
  criteriaCount: number;
  participants: PublicParticipantSummary[];
}

type FilterTab = "all" | "unvoted" | "voted";

export function VoterHomeClient() {
  const { showToast } = useToast();
  const [data, setData] = useState<InitPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterTab>("all");
  const [loggingOut, setLoggingOut] = useState(false);

  const loadInit = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/public/init", { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat daftar peserta");
      const json: InitPayload = await res.json();
      setData(json);
    } catch {
      setError("Tidak dapat memuat daftar peserta. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInit();
  }, [loadInit]);

  const refreshInitSilently = useCallback(async () => {
    try {
      const res = await fetch("/api/public/init", {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return;
      const json: InitPayload = await res.json();
      setData(json);
    } catch {
      // Keep current view silently on transient polling errors
    }
  }, []);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void refreshInitSilently();
      }
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshInitSilently();
      }
    }, 8000);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refreshInitSilently]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/voter/logout", { method: "POST" });
      showToast("Anda telah keluar dari akun.", "info");
      await loadInit();
    } catch {
      showToast("Gagal keluar. Silakan coba lagi.", "error");
    } finally {
      setLoggingOut(false);
    }
  }

  const votedCount = useMemo(
    () => data?.participants.filter((p) => p.hasVoted).length ?? 0,
    [data]
  );

  const onStageParticipant = useMemo(
    () => data?.participants.find((p) => p.isOnStage) ?? null,
    [data]
  );

  const filteredParticipants = useMemo(() => {
    if (!data) return [];
    const query = search.trim().toLowerCase();

    return data.participants.filter((p) => {
      if (filter === "unvoted" && p.hasVoted) return false;
      if (filter === "voted" && !p.hasVoted) return false;

      if (!query) return true;
      const orderStr = String(p.orderNo);
      const paddedOrder = orderStr.padStart(2, "0");
      return (
        p.name.toLowerCase().includes(query) ||
        orderStr.includes(query) ||
        paddedOrder.includes(query) ||
        (p.outfitTitle?.toLowerCase().includes(query) ?? false) ||
        (p.category?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [data, search, filter]);

  if (loading) {
    return (
      <main className="editorial-shell min-h-dvh space-y-5 py-6" aria-busy="true" aria-label="Memuat daftar peserta">
        <div className="h-10 w-40 animate-pulse rounded-lg bg-subtle" />
        <div className="runway-hero animate-pulse before:hidden" />
        <div className="h-20 animate-pulse rounded-2xl bg-subtle" />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 py-12 text-center">
        <div className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
          <p className="section-title">
            Koneksi Terganggu
          </p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {error || "Terjadi kesalahan saat memuat halaman."}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadInit();
            }}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--action-primary)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--action-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" />
            Muat Ulang
          </button>
        </div>
      </main>
    );
  }

  const totalCount = data.participants.length;
  const isLoggedIn = Boolean(data.voter && data.wallet);
  const SessionIcon = data.event.votingOpen ? Radio : Lock;
  const participantHref = (id: string) => isLoggedIn ? `/vote/${id}` : `/login?next=/vote/${id}`;

  return (
    <div className="min-h-dvh">
      {isLoggedIn && data.wallet ? (
        <WalletBar
          pointBudget={data.wallet.pointBudget}
          remainingPoints={data.wallet.remainingPoints}
          allowEditVote={data.event.allowEditVote}
          voter={data.voter}
          onLogout={handleLogout}
          loggingOut={loggingOut}
        />
      ) : (
        <nav aria-label="Akun penonton" className="border-b border-hairline">
          <div className="editorial-shell flex min-h-[4.25rem] items-center justify-between gap-2">
            <Link href="/" className="flex min-w-0 items-center gap-2.5 font-semibold">
              <RunwayMark />
              <span className="line-clamp-2 text-sm leading-tight [overflow-wrap:anywhere] sm:text-base">{data.event.eventName}</span>
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              <ButtonLink href="/login" variant="ghost" size="sm">Masuk</ButtonLink>
              {data.registration.canRegister && (
                <ButtonLink href="/register" size="sm">Daftar</ButtonLink>
              )}
            </div>
          </div>
        </nav>
      )}

      <main className="editorial-shell pb-14 pt-4 sm:pt-7">
        {onStageParticipant && (
          <section
            aria-label="Peserta sedang tampil di panggung"
            className="animate-fade-up mb-4 overflow-hidden rounded-2xl border border-gold/45 bg-[linear-gradient(135deg,#fffdf6_0%,#fbf5e3_58%,#f3ead4_100%)] p-4 shadow-[0_10px_28px_-14px_rgba(120,91,42,0.28)] sm:mb-5 sm:p-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
                <ParticipantAvatar
                  name={onStageParticipant.name}
                  photoUrl={onStageParticipant.photoUrl}
                  sizeClass="size-16 sm:size-20 shrink-0"
                  roundedClass="rounded-xl border border-gold/35"
                  loading="eager"
                  editorial
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold">
                      <span className="relative flex size-2" aria-hidden="true">
                        <span className="animate-live-beacon absolute inline-flex size-full rounded-full bg-gold" />
                        <span className="relative inline-flex size-2 rounded-full bg-gold" />
                      </span>
                      Sedang Tampil di Panggung
                    </span>
                    <span className="rounded-md bg-action px-2 py-0.5 text-[11px] font-bold tracking-wider text-white">
                      #{String(onStageParticipant.orderNo).padStart(2, "0")}
                    </span>
                  </div>
                  <h2 className="font-editorial mt-1 truncate text-xl font-semibold tracking-tight text-ink sm:text-2xl">
                    {onStageParticipant.name}
                  </h2>
                  {(onStageParticipant.outfitTitle || onStageParticipant.category) && (
                    <p className="mt-0.5 truncate text-xs text-muted sm:text-sm">
                      {[onStageParticipant.outfitTitle, onStageParticipant.category]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                {onStageParticipant.myPoints > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-success-soft px-2.5 py-1.5 text-xs font-semibold text-success">
                    <Check className="size-3.5" aria-hidden="true" />
                    {onStageParticipant.myPoints} poin Anda
                  </span>
                )}
                <Link
                  href={participantHref(onStageParticipant.id)}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-action px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--action-primary-hover)] sm:w-auto"
                >
                  {!isLoggedIn
                    ? "Masuk untuk Menilai"
                    : onStageParticipant.myPoints > 0
                    ? "Ubah Penilaian"
                    : "Nilai Peserta Ini"}
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>
        )}

        <header className="runway-hero animate-fade-up px-6 pb-7 pt-28 sm:px-11 sm:pb-11 lg:px-16 lg:pb-14">
          <div className="min-w-0">
            <p className="editorial-label mb-4 flex items-center gap-2.5 text-gold">
              <span className="h-px w-5 bg-current" aria-hidden="true" /> Voting Penonton
            </p>
            <h1 className="font-editorial font-semibold">{data.event.eventName}</h1>
            {data.event.eventSubtitle && (
              <p className="mt-4 max-w-[38ch] text-sm leading-relaxed text-muted sm:mt-5 sm:text-base">
                {data.event.eventSubtitle}
              </p>
            )}
            <a href="#peserta" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--action-primary-hover)] sm:mt-7">
              Lihat peserta <ArrowDownRight className="size-4" />
            </a>
          </div>
        </header>

        <div className="animate-fade-up mt-4 grid gap-2.5 sm:mt-5 md:grid-cols-[1fr_1fr]" style={{ animationDelay: "80ms" }}>
          <div role="status" className={`flex min-w-0 items-start gap-3 rounded-xl border p-3.5 sm:p-4 ${data.event.votingOpen ? "border-success/20 bg-success-soft text-success" : "border-danger/20 bg-danger-soft text-danger"}`}>
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface">
              <SessionIcon className="size-4" strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-sm font-bold">{data.event.votingOpen ? "Voting dibuka" : "Voting ditutup"}</p>
              <p className="mt-0.5 text-xs leading-relaxed">
                {data.event.votingOpen ? "Pilih peserta untuk mengalokasikan poin." : "Pengiriman dan perubahan poin sedang dikunci panitia."}
              </p>
            </div>
          </div>
          <div className="flex min-w-0 items-start gap-3 rounded-xl border border-hairline bg-surface p-3.5 sm:p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gold-soft text-gold">
              {isLoggedIn ? <Users className="size-4" /> : <Coins className="size-4" />}
            </span>
            <div>
              <p className="text-sm font-bold">
                {isLoggedIn ? `${votedCount} dari ${totalCount} peserta diberi poin` : `${data.event.pointBudget} poin per akun`}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                {isLoggedIn ? "Progres penilaian Anda." : <>Gunakan <Link href="/login" className="font-semibold text-action underline underline-offset-2">akun penonton</Link> untuk memberi poin.</>}
              </p>
              {!isLoggedIn && !data.registration.canRegister && (
                <p className="mt-1 text-xs leading-relaxed text-muted">{data.registration.message}</p>
              )}
            </div>
          </div>
        </div>

        <section id="peserta" aria-labelledby="peserta-title" className={`mt-10 sm:mt-13 ${isLoggedIn ? "scroll-mt-36" : "scroll-mt-4"}`}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4 sm:mb-6">
            <div>
              <p className="editorial-label text-gold">{totalCount} Peserta</p>
              <h2 id="peserta-title" className="page-title mt-1">Daftar peserta</h2>
            </div>
            {totalCount > 0 && (
              <div className="relative w-full sm:max-w-[19rem]">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama atau nomor peserta"
                  aria-label="Cari nama atau nomor peserta"
                  className="h-11 w-full rounded-xl border border-hairline bg-surface pl-10 pr-3 text-base placeholder:text-sm placeholder:text-muted sm:text-sm"
                />
              </div>
            )}
          </div>

          {isLoggedIn && totalCount > 0 && (
            <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl border border-hairline bg-subtle p-1 sm:inline-grid" role="group" aria-label="Filter peserta">
              {([
                { id: "all", label: `Semua (${totalCount})` },
                { id: "unvoted", label: `Belum (${totalCount - votedCount})` },
                { id: "voted", label: `Sudah (${votedCount})` },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  aria-pressed={filter === tab.id}
                  className={`min-h-10 rounded-lg px-2 text-xs font-semibold transition-colors sm:px-4 ${filter === tab.id ? "bg-surface text-action shadow-xs" : "text-muted hover:text-ink"}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {totalCount === 0 ? (
            <div className="rounded-2xl border border-dashed border-hairline bg-surface p-8 text-center sm:p-12">
              <Users className="mx-auto mb-3 size-6 text-gold" />
              <p className="section-title">Belum ada peserta aktif</p>
              <p className="mt-1 text-sm text-muted">Panitia sedang menyiapkan daftar peserta acara.</p>
            </div>
          ) : filteredParticipants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-hairline bg-surface p-8 text-center">
              <p className="text-sm font-medium">Tidak ada peserta yang cocok dengan pencarian atau filter.</p>
              <button type="button" onClick={() => { setSearch(""); setFilter("all"); }} className="mt-2 min-h-11 px-3 text-sm font-semibold text-action underline underline-offset-4">
                Reset filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {[...filteredParticipants].sort((a, b) => Number(b.isOnStage) - Number(a.isOnStage)).map((participant, idx) => (
                <div
                  key={participant.id}
                  className="animate-fade-up h-full min-w-0"
                  style={{ animationDelay: `${Math.min(idx, 11) * 40}ms` }}
                >
                  <ParticipantCard participant={participant} href={participantHref(participant.id)} />
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
