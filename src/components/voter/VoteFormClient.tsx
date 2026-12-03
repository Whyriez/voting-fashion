"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  RotateCcw,
} from "lucide-react";
import { ParticipantAvatar } from "@/components/voter/ParticipantAvatar";
import { StarRatingInput } from "@/components/voter/StarRatingInput";
import { VotingStatusBanner } from "@/components/voter/VotingStatusBanner";
import { WalletBar } from "@/components/voter/WalletBar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

interface ParticipantDetailResponse {
  event: {
    eventName: string;
    votingOpen: boolean;
    allowEditVote: boolean;
    maxRating: number;
    pointBudget: number;
  };
  voter: {
    id: string;
    name: string;
    username: string;
    satkerName: string;
  };
  wallet: {
    pointBudget: number;
    usedPoints: number;
    remainingPoints: number;
    myPointsOnThisParticipant: number;
    maxSpendableHere: number;
  };
  participant: {
    id: string;
    orderNo: number;
    name: string;
    category: string | null;
    outfitTitle: string | null;
    photoUrl: string | null;
    isOnStage: boolean;
  };
  criteria: Array<{
    id: string;
    name: string;
    description: string | null;
  }>;
  myScores: Record<string, number>;
}

interface VoteFormClientProps {
  participantId: string;
}

export function VoteFormClient({ participantId }: VoteFormClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [data, setData] = useState<ParticipantDetailResponse | null>(null);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [retractModalOpen, setRetractModalOpen] = useState(false);
  const [retracting, setRetracting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [savedPoints, setSavedPoints] = useState(0);
  const [nextParticipantId, setNextParticipantId] = useState<string | null>(null);

  const draftKey = `fashion_vote_draft_${participantId}`;

  const loadDetail = useCallback(async () => {
    setError(null);
    setNotFound(false);
    try {
      const res = await fetch(`/api/public/participants/${participantId}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.replace(`/login?next=/vote/${participantId}`);
        return;
      }
      if (res.status === 404) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      if (!res.ok) throw new Error("Gagal memuat detail peserta");
      const json: ParticipantDetailResponse = await res.json();
      setData(json);

      const initialScores: Record<string, number> = {};
      for (const c of json.criteria) {
        const val = json.myScores[c.id];
        if (
          typeof val === "number" &&
          Number.isInteger(val) &&
          val >= 0 &&
          val <= json.event.maxRating
        ) {
          initialScores[c.id] = val;
        } else {
          initialScores[c.id] = 0;
        }
      }

      if (json.wallet.myPointsOnThisParticipant > 0) {
        setRatings(initialScores);
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(draftKey);
        }
      } else if (typeof window !== "undefined") {
        let restored = { ...initialScores };
        try {
          const savedDraft = window.localStorage.getItem(draftKey);
          if (savedDraft) {
            const parsed = JSON.parse(savedDraft) as Record<string, unknown>;
            const candidate: Record<string, number> = { ...initialScores };
            let validDraft = true;
            let draftSum = 0;

            for (const c of json.criteria) {
              const rawVal = parsed[c.id];
              if (rawVal === undefined) continue;
              if (
                typeof rawVal === "number" &&
                Number.isInteger(rawVal) &&
                rawVal >= 0 &&
                rawVal <= json.event.maxRating
              ) {
                candidate[c.id] = rawVal;
                draftSum += rawVal;
              } else {
                validDraft = false;
              }
            }

            if (validDraft && draftSum <= json.wallet.maxSpendableHere) {
              restored = candidate;
            } else {
              window.localStorage.removeItem(draftKey);
            }
          }
        } catch {
          window.localStorage.removeItem(draftKey);
        }
        setRatings(restored);
      } else {
        setRatings(initialScores);
      }
    } catch {
      setError("Gagal memuat formulir alokasi poin. Periksa koneksi Anda.");
    } finally {
      setLoading(false);
    }
  }, [participantId, draftKey, router]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const hasExistingVote = useMemo(
    () => (data ? data.wallet.myPointsOnThisParticipant > 0 : false),
    [data]
  );

  const isLocked = useMemo(() => {
    if (!data) return true;
    if (!data.event.votingOpen) return true;
    if (hasExistingVote && !data.event.allowEditVote) return true;
    return false;
  }, [data, hasExistingVote]);

  const currentAllocated = useMemo(() => {
    if (!data) return 0;
    return data.criteria.reduce((acc, c) => acc + (ratings[c.id] ?? 0), 0);
  }, [data, ratings]);

  const remainingAfterEdit = useMemo(() => {
    if (!data) return 0;
    return Math.max(0, data.wallet.maxSpendableHere - currentAllocated);
  }, [data, currentAllocated]);

  const maxPossibleHere = useMemo(() => {
    if (!data) return 0;
    return Math.min(
      data.criteria.length * data.event.maxRating,
      data.wallet.maxSpendableHere
    );
  }, [data]);

  function handleChangeRating(criterionId: string, points: number) {
    if (isLocked || !data) return;

    const currentForThis = ratings[criterionId] ?? 0;
    const allocatedOnOtherCriteria = currentAllocated - currentForThis;
    const maxAllowedForThis = Math.min(
      data.event.maxRating,
      Math.max(0, data.wallet.maxSpendableHere - allocatedOnOtherCriteria)
    );

    if (points < 0 || points > maxAllowedForThis) {
      return;
    }

    setRatings((prev) => {
      const next = { ...prev, [criterionId]: points };
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(draftKey, JSON.stringify(next));
        } catch {
          // Ignore quota error
        }
      }
      return next;
    });
  }

  async function submitRatings(payloadRatings: Array<{ criterionId: string; rating: number }>) {
    if (!data) return;

    let deviceHash: string | undefined;
    if (typeof window !== "undefined") {
      try {
        const storageKey = "fashion_device_id";
        let existingId = window.localStorage.getItem(storageKey);
        if (!existingId) {
          existingId =
            typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
              ? crypto.randomUUID()
              : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
          window.localStorage.setItem(storageKey, existingId);
        }
        deviceHash = existingId;
      } catch {
        // Ignore storage restrictions
      }
    }

    const res = await fetch("/api/public/votes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        participantId: data.participant.id,
        ratings: payloadRatings,
        deviceHash,
      }),
    });
    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(json.error || "Gagal menyimpan alokasi poin.");
    }

    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }
    }

    return json as {
      message: string;
      myPoints: number;
      wallet: { pointBudget: number; usedPoints: number; remainingPoints: number };
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data || isLocked || submitting) return;
    if (!hasExistingVote && currentAllocated === 0) return;

    setSubmitting(true);
    try {
      const result = await submitRatings(
        data.criteria.map((c) => ({
          criterionId: c.id,
          rating: ratings[c.id] ?? 0,
        }))
      );

      // Fetch next unvoted participant for seamless flow
      try {
        const initRes = await fetch("/api/public/init", { cache: "no-store" });
        if (initRes.ok) {
          const initJson = await initRes.json();
          const nextUnvoted = (
            initJson.participants as Array<{ id: string; hasVoted: boolean }>
          ).find((p) => !p.hasVoted && p.id !== data.participant.id);
          setNextParticipantId(nextUnvoted?.id ?? null);
        }
      } catch {
        setNextParticipantId(null);
      }

      setSavedPoints(result?.myPoints ?? currentAllocated);
      setSubmittedSuccess(true);
      showToast(result?.message || "Alokasi poin berhasil disimpan!", "success");
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Koneksi bermasalah. Draf alokasi tetap tersimpan.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetractAllPoints() {
    if (!data || isLocked || retracting) return;
    setRetracting(true);
    try {
      const zeroRatings = data.criteria.map((c) => ({
        criterionId: c.id,
        rating: 0,
      }));
      const result = await submitRatings(zeroRatings);
      setRetractModalOpen(false);
      showToast(
        result?.message || "Semua poin peserta ditarik kembali ke dompet.",
        "success"
      );
      setLoading(true);
      await loadDetail();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menarik poin.",
        "error"
      );
    } finally {
      setRetracting(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto min-h-screen max-w-xl px-4 py-6">
        <div className="space-y-4">
          <div className="h-14 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-36 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
          <div className="h-40 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
          <div className="h-40 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
        </div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 text-center">
        <div className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
          <h1 className="section-title">
            Peserta Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Peserta ini mungkin tidak aktif atau telah dihapus oleh panitia.
          </p>
          <ButtonLink href="/" className="mt-5">Kembali ke daftar peserta</ButtonLink>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 text-center">
        <div className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
          <p className="text-sm text-[var(--text-secondary)]">{error}</p>
          <div className="mt-5 flex justify-center gap-2">
            <ButtonLink href="/" variant="secondary">Kembali</ButtonLink>
            <Button
              onClick={() => {
                setLoading(true);
                loadDetail();
              }}
            >
              Coba Lagi
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const orderLabel = `#${String(data.participant.orderNo).padStart(2, "0")}`;

  if (submittedSuccess) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 py-10">
        <div className="animate-modal-in w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--status-success-soft)] text-[var(--status-success)]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
            Terima Kasih
          </p>
          <h1 className="section-title mt-1">
            {savedPoints > 0 ? "Alokasi Poin Tersimpan" : "Poin Dikembalikan"}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {savedPoints > 0 ? (
              <>
                Total <strong className="tabular-nums text-[var(--text-primary)]">{savedPoints} poin</strong>{" "}
                Anda untuk{" "}
                <span className="font-semibold text-[var(--text-primary)]">
                  {orderLabel} {data.participant.name}
                </span>{" "}
                telah dicatat. Sisa saldo:{" "}
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {remainingAfterEdit} poin
                </strong>
                .
              </>
            ) : (
              <>
                Seluruh poin untuk{" "}
                <span className="font-semibold text-[var(--text-primary)]">
                  {orderLabel} {data.participant.name}
                </span>{" "}
                telah dikembalikan ke dompet Anda.
              </>
            )}
          </p>

          <div className="mt-6 space-y-2.5">
            {nextParticipantId && (
              <Button
                size="lg"
                className="w-full"
                onClick={() => router.push(`/vote/${nextParticipantId}`)}
              >
                Nilai Peserta Berikutnya
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
            <ButtonLink
              href="/"
              variant={nextParticipantId ? "secondary" : "primary"}
              size="lg"
              className="w-full"
            >
              Lihat Daftar Peserta
            </ButtonLink>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className={`min-h-dvh ${data.criteria.length > 0 && !isLocked ? "pb-40" : "pb-10"}`}>
      <WalletBar
        pointBudget={data.wallet.pointBudget}
        remainingPoints={remainingAfterEdit}
        allowEditVote={data.event.allowEditVote}
        voter={data.voter}
        backHref="/"
        backLabel="Daftar Peserta"
        rightBadgeText={`PESERTA ${orderLabel}`}
      />

      <main className="editorial-shell max-w-5xl space-y-4 pt-4 sm:pt-7">
        <VotingStatusBanner votingOpen={data.event.votingOpen} />

        {hasExistingVote && data.event.votingOpen && !data.event.allowEditVote && (
          <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5 text-sm text-[var(--text-secondary)]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-primary)]" />
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                Anda sudah mengalokasikan {data.wallet.myPointsOnThisParticipant} poin ke peserta ini
              </p>
              <p className="mt-0.5 text-xs">
                Panitia tidak mengaktifkan perubahan poin. Berikut adalah alokasi yang telah Anda kirim.
              </p>
            </div>
          </div>
        )}

        <div className="grid min-w-0 items-start gap-5 md:grid-cols-[minmax(0,.8fr)_minmax(0,1.45fr)] md:gap-7">
          <section className="animate-fade-up grid min-w-0 grid-cols-[5.25rem_minmax(0,1fr)] overflow-hidden rounded-2xl border border-hairline bg-surface md:sticky md:top-23 md:grid-cols-1">
            <ParticipantAvatar
              name={data.participant.name}
              photoUrl={data.participant.photoUrl}
              sizeClass="min-h-[8rem] h-full w-full md:aspect-[5/4] md:h-auto"
              roundedClass="rounded-none border-0"
              loading="eager"
              editorial
            />
            <div className="min-w-0 p-4 md:p-6">
              <h1 className="section-title">
                {data.participant.name}
              </h1>
              {data.participant.outfitTitle && (
                <p className="mt-1 text-sm font-medium [overflow-wrap:anywhere]">
                  {data.participant.outfitTitle}
                </p>
              )}
              {data.participant.category && (
                <p className="mt-1 text-xs text-muted [overflow-wrap:anywhere]">
                  {data.participant.category}
                </p>
              )}
              {data.participant.isOnStage && (
                <span className="mt-3 inline-flex items-center gap-2 rounded-md bg-gold-soft px-2.5 py-1 text-[11px] font-semibold text-gold">
                  <span className="relative flex size-2" aria-hidden="true">
                    <span className="animate-live-beacon absolute inline-flex size-full rounded-full bg-gold" />
                    <span className="relative inline-flex size-2 rounded-full bg-gold" />
                  </span>
                  Sedang tampil
                </span>
              )}
            </div>
          </section>

          <section className="min-w-0 space-y-3.5" aria-labelledby="penilaian-title">
            <div className="border-b border-hairline pb-3">
              <h2 id="penilaian-title" className="section-title">Alokasi poin</h2>
              {!isLocked && <p className="mt-1 text-sm text-muted">Bagikan poin Anda ke aspek yang ingin dinilai.</p>}
            </div>
            {data.criteria.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
                Panitia belum mengaktifkan aspek penilaian.
              </div>
            ) : (
              <form id="vote-form" onSubmit={handleSubmit} className="space-y-3.5">
                {data.criteria.map((criterion) => {
                  const currentValue = ratings[criterion.id] ?? 0;
                  const allocatedOnOtherCriteria = currentAllocated - currentValue;
                  const maxAllowed = Math.min(
                    data.event.maxRating,
                    Math.max(0, data.wallet.maxSpendableHere - allocatedOnOtherCriteria)
                  );

                  return (
                    <section
                      key={criterion.id}
                      className="animate-fade-up rounded-2xl border border-hairline bg-surface p-3.5 sm:p-5"
                    >
                      <div className="mb-3">
                        <h3 className="text-base font-bold">{criterion.name}</h3>
                        {criterion.description && (
                          <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {criterion.description}
                          </p>
                        )}
                      </div>

                      <StarRatingInput
                        criterionId={criterion.id}
                        criterionName={criterion.name}
                        maxRating={data.event.maxRating}
                        maxAllowed={maxAllowed}
                        value={currentValue}
                        onChange={(val) => handleChangeRating(criterion.id, val)}
                        disabled={isLocked || submitting || retracting}
                      />
                    </section>
                  );
                })}
              </form>
            )}

            {hasExistingVote && data.event.allowEditVote && data.event.votingOpen && (
              <div className="pt-1 text-center">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setRetractModalOpen(true)}
                  disabled={submitting || retracting}
                  className="w-full text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Tarik Semua Poin ({data.wallet.myPointsOnThisParticipant} Poin)
                </Button>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Sticky Bottom Action Bar */}
      {data.criteria.length > 0 && !isLocked && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-surface/95 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_#2531260c] backdrop-blur-sm">
          <div className="editorial-shell flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <dl className="tabular-nums flex justify-between gap-2 text-xs text-muted sm:gap-5">
              <div>
                <dt>Poin peserta ini</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink">{currentAllocated} / {maxPossibleHere}</dd>
              </div>
              <div className="text-right sm:border-l sm:border-hairline sm:pl-5 sm:text-left">
                <dt>Sisa setelah simpan</dt>
                <dd className="mt-0.5 text-sm font-bold text-ink">{remainingAfterEdit} poin</dd>
              </div>
            </dl>
            <Button
              type="submit"
              form="vote-form"
              size="lg"
              loading={submitting}
              disabled={
                submitting ||
                retracting ||
                (!hasExistingVote && currentAllocated === 0)
              }
              className="w-full sm:w-auto sm:min-w-52"
            >
              {hasExistingVote
                ? currentAllocated === 0
                  ? "Tarik Semua Poin & Simpan"
                  : "Perbarui Alokasi Poin"
                : "Simpan Alokasi Poin"}
            </Button>
          </div>
        </div>
      )}

      <Modal
        open={retractModalOpen}
        onClose={() => setRetractModalOpen(false)}
        title="Tarik Semua Poin?"
        subtitle={`Seluruh ${data.wallet.myPointsOnThisParticipant} poin dari ${data.participant.name} akan dikembalikan ke dompet Anda.`}
        maxWidthClass="max-w-sm"
      >
        <p className="text-sm text-[var(--text-secondary)]">
          Status peserta akan kembali menjadi <strong>Belum Diberi Poin</strong> dan saldo dompet Anda bertambah{" "}
          <strong className="tabular-nums text-[var(--text-primary)]">
            +{data.wallet.myPointsOnThisParticipant} poin
          </strong>
          .
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => setRetractModalOpen(false)}
            disabled={retracting}
          >
            Batal
          </Button>
          <Button
            variant="danger"
            onClick={handleRetractAllPoints}
            loading={retracting}
          >
            Ya, Tarik Semua Poin
          </Button>
        </div>
      </Modal>
    </div>
  );
}
