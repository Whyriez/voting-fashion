"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Lock, RotateCcw, Star } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { StarRatingInput } from "@/components/voter/StarRatingInput";
import type { PublicParticipantSummary } from "@/components/voter/ParticipantCard";

interface VoteDetail {
  participant: PublicParticipantSummary;
  event: { votingOpen: boolean; maxRating: number };
  selection: { used: number; limit: number };
  criteria: Array<{ id: string; name: string; description: string | null }>;
  ratings: Record<string, number>;
}

export function VoteFormClient({ participantId }: { participantId: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = useState<VoteDetail | null>(null);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const returnTo = `/vote/${participantId}`;

  const fetchDetail = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(`/api/public/participants/${encodeURIComponent(participantId)}`, {
      cache: "no-store", signal,
    });
    if (response.status === 401) {
      router.replace(`/login?next=${encodeURIComponent(returnTo)}`);
      return;
    }
    if (!response.ok) {
      if (response.status === 404) setData(null);
      throw new Error(response.status === 404 ? "Peserta tidak tersedia." : "Gagal memuat peserta.");
    }
    const detail: VoteDetail = await response.json();
    setError("");
    setData(detail);
    setRatings(detail.ratings);
  }, [participantId, returnTo, router]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchDetail(controller.signal).catch((failure: Error) => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [fetchDetail]);

  const participant = data?.participant;
  const atLimit = Boolean(data && data.selection.used >= data.selection.limit);
  const canRate = Boolean(data?.event.votingOpen && participant?.isActive && (participant.hasVoted || !atLimit));
  const entered = data?.criteria.filter(({ id }) => ratings[id] > 0 && ratings[id] <= data.event.maxRating).length ?? 0;
  const complete = Boolean(data?.criteria.length && entered === data.criteria.length);
  const hasSavedRatings = Boolean(data && Object.keys(data.ratings).length);
  const showRating = canRate || Boolean(participant?.hasVoted);

  async function save(action: "select" | "reset") {
    if (busy || !data) return;
    if (action === "select" && (!canRate || !complete)) return;

    const payload = action === "reset" ? { participantId, action } : {
      participantId, action,
      ratings: data.criteria.map(({ id }) => ({ criterionId: id, rating: ratings[id] })),
    };

    setBusy(true);
    try {
      const response = await fetch("/api/public/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        showToast(result.error || "Gagal menyimpan penilaian.", "error");
      } else {
        setConfirmReset(false);
        showToast(action === "select" ? "Penilaian tersimpan." : "Pilihan dibatalkan. Satu tempat tersedia kembali.", "success");
        if (action === "reset" && !data.participant.isActive) {
          router.push("/#peserta");
          return;
        }
      }
      await fetchDetail();
    } catch {
      showToast("Koneksi bermasalah. Coba lagi.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="editorial-shell max-w-6xl pb-16 pt-5 sm:pt-8">
      <ButtonLink href="/#peserta" variant="ghost" className="mb-4">
        <ArrowLeft className="size-4" /> Daftar peserta
      </ButtonLink>
      {!data || !participant ? (
        <div className="rounded-2xl border border-hairline bg-surface p-6 text-sm text-muted" role="status">
          {error || "Memuat peserta…"}
        </div>
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,.8fr)_minmax(0,1.35fr)]">
          <section className="min-w-0 overflow-hidden rounded-2xl border border-hairline bg-surface md:sticky md:top-6">
            <header className="border-b border-hairline bg-[radial-gradient(ellipse_at_top_right,#e3ead9,transparent_80%)] p-4 [overflow-wrap:anywhere] sm:p-5">
              <p className="editorial-label text-gold">Peserta #{String(participant.orderNo).padStart(2, "0")}</p>
              <h1 className="section-title mt-2">{participant.name}</h1>
              {participant.outfitTitle && <p className="mt-2 text-sm font-semibold">{participant.outfitTitle}</p>}
              {participant.category && <p className="mt-1 text-sm text-muted">{participant.category}</p>}
              {!participant.isActive && <p className="mt-2 text-sm text-danger">Peserta tidak aktif</p>}
            </header>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="rounded-xl border border-hairline bg-canvas p-3.5">
                <p className="text-sm font-semibold">{data.selection.used} dari {data.selection.limit} pilihan terpakai</p>
                <div className="mt-2.5 flex gap-2" aria-hidden="true">
                  {Array.from({ length: data.selection.limit }, (_, index) => (
                    <span key={index} className={`h-1.5 flex-1 rounded-full ${index < data.selection.used ? "bg-action" : "bg-hairline"}`} />
                  ))}
                </div>
              </div>
              {participant.hasVoted && (
                <p className="flex items-center gap-2 text-sm font-semibold text-success">
                  <Check className="size-4" /> Peserta ini sudah Anda pilih
                </p>
              )}
              {data.event.votingOpen && participant.hasVoted && (
                <Button variant="secondary" onClick={() => setConfirmReset(true)} disabled={busy}>
                  <RotateCcw className="size-4" /> Batalkan pilihan
                </Button>
              )}
            </div>
          </section>

          <section className="min-w-0 space-y-3" aria-labelledby="rating-heading">
            <h2 id="rating-heading" className="section-title">Penilaian per aspek</h2>
            {!data.event.votingOpen && (
              <p role="status" className="flex items-center gap-2 rounded-xl border border-hairline bg-surface p-4 text-sm text-muted">
                <Lock className="size-4" /> Sesi voting ditutup.
              </p>
            )}
            {!participant.hasVoted && data.event.votingOpen && atLimit && (
              <p role="status" className="flex items-start gap-2 rounded-xl border border-hairline bg-surface p-4 text-sm text-muted">
                <Lock className="mt-0.5 size-4 shrink-0" />
                Ketiga pilihan sudah terpakai. Batalkan salah satu pilihan dari detail peserta untuk menilai peserta lain.
              </p>
            )}
            {showRating && data.criteria.length === 0 && (
              <p role="status" className="rounded-xl border border-hairline bg-surface p-4 text-sm text-muted">
                Panitia belum mengaktifkan aspek penilaian.
              </p>
            )}
            {showRating && data.criteria.length > 0 && (
              <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void save("select"); }}>
                {canRate && <p className="text-sm text-muted">Beri bintang pada setiap aspek untuk menyimpan pilihan.</p>}
                {data.criteria.map((criterion) => (
                  <div key={criterion.id} className="min-w-0 rounded-xl border border-hairline bg-surface p-3 sm:p-4">
                    <h3 className="font-semibold">{criterion.name}</h3>
                    {criterion.description && <p className="mt-1 text-xs leading-relaxed text-muted">{criterion.description}</p>}
                    <div className="mt-3">
                      <StarRatingInput criterionId={criterion.id} criterionName={criterion.name}
                        maxRating={data.event.maxRating} value={ratings[criterion.id] ?? 0}
                        onChange={(rating) => setRatings((current) => ({ ...current, [criterion.id]: rating }))}
                        disabled={!canRate || busy} />
                    </div>
                  </div>
                ))}
                {canRate && (
                  <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-surface/95 p-3 backdrop-blur-sm">
                    <p className="text-xs text-muted">{entered} dari {data.criteria.length} aspek dinilai</p>
                    <Button type="submit" loading={busy} disabled={!complete}>
                      <Star className="size-4" /> {hasSavedRatings ? "Simpan perubahan" : "Simpan penilaian"}
                    </Button>
                  </div>
                )}
              </form>
            )}
          </section>
        </div>
      )}
      <Modal open={confirmReset} onClose={() => { if (!busy) setConfirmReset(false); }}
        title="Batalkan pilihan?" subtitle={participant ? `Penilaian untuk ${participant.name} akan dihapus dan satu tempat pilihan tersedia kembali.` : undefined}>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirmReset(false)}>Kembali</Button>
          <Button variant="danger" loading={busy} onClick={() => void save("reset")}>Ya, batalkan</Button>
        </div>
      </Modal>
    </main>
  );
}
