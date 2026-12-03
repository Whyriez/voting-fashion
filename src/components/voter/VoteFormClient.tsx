"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Heart, Lock, RotateCcw } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ParticipantAvatar } from "@/components/voter/ParticipantAvatar";
import type { PublicParticipantSummary } from "@/components/voter/ParticipantCard";

interface VoteDetail {
  participant: PublicParticipantSummary;
  event: { votingOpen: boolean };
  selection: { used: number; limit: number };
}

export function VoteFormClient({ participantId }: { participantId: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [data, setData] = useState<VoteDetail | null>(null);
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
  }, [participantId, returnTo, router]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchDetail(controller.signal).catch((failure: Error) => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [fetchDetail]);

  async function save(action: "select" | "reset") {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/public/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantId, action }),
      });
      const result = await response.json();
      if (!response.ok) {
        showToast(result.error || "Gagal menyimpan pilihan.", "error");
      } else {
        setConfirmReset(false);
        showToast(action === "select" ? "Pilihan Anda tersimpan." : "Pilihan dibatalkan. Satu tempat tersedia kembali.", "success");
        if (action === "reset" && !data?.participant.isActive) {
          router.push("/");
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

  const participant = data?.participant;
  const atLimit = Boolean(data && data.selection.used >= data.selection.limit);
  const canSelect = Boolean(data?.event.votingOpen && participant?.isActive && !atLimit);

  return (
    <main className="editorial-shell max-w-4xl py-5 sm:py-8">
      <ButtonLink href="/#peserta" variant="ghost" className="mb-4">
        <ArrowLeft className="size-4" /> Daftar peserta
      </ButtonLink>
      {!data || !participant ? (
        <div className="rounded-2xl border border-hairline bg-surface p-6 text-sm text-muted" role="status">
          {error || "Memuat peserta…"}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-hairline bg-surface sm:grid sm:grid-cols-[minmax(0,.95fr)_minmax(0,1.25fr)]">
          <ParticipantAvatar name={participant.name} photoUrl={participant.photoUrl} editorial loading="eager"
            sizeClass="h-52 w-full sm:h-full sm:min-h-80" roundedClass="rounded-none border-0" />
          <section className="min-w-0 space-y-5 p-5 sm:p-8">
            <header>
              <p className="editorial-label text-gold">Peserta #{String(participant.orderNo).padStart(2, "0")}</p>
              <h1 className="page-title mt-2">{participant.name}</h1>
              {participant.outfitTitle && <p className="mt-2 font-semibold">{participant.outfitTitle}</p>}
              {participant.category && <p className="mt-1 text-sm text-muted">{participant.category}</p>}
              {!participant.isActive && <p className="mt-2 text-sm text-danger">Peserta tidak aktif</p>}
            </header>

            <div className="rounded-xl border border-hairline bg-canvas p-4">
              <p className="text-sm font-semibold">{data.selection.used} dari {data.selection.limit} pilihan terpakai</p>
              <div className="mt-3 flex gap-2" aria-hidden="true">
                {Array.from({ length: data.selection.limit }, (_, index) => (
                  <div key={index} className={`h-1.5 flex-1 rounded-full ${index < data.selection.used ? "bg-action" : "bg-hairline"}`} />
                ))}
              </div>
            </div>

            {participant.hasVoted ? (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-success">
                  <Check className="size-4" /> Peserta ini sudah Anda pilih
                </p>
                {data.event.votingOpen ? (
                  <Button variant="secondary" onClick={() => setConfirmReset(true)} disabled={busy}>
                    <RotateCcw className="size-4" /> Batalkan pilihan
                  </Button>
                ) : <p className="text-sm text-muted">Sesi voting ditutup.</p>}
              </div>
            ) : canSelect ? (
              <Button size="lg" loading={busy} className="w-full sm:w-auto" onClick={() => void save("select")}>
                <Heart className="size-4" /> Pilih peserta ini
              </Button>
            ) : (
              <p role="status" className="flex items-start gap-2 text-sm text-muted">
                <Lock className="mt-0.5 size-4 shrink-0" />
                {!data.event.votingOpen ? "Sesi voting ditutup." : "Ketiga pilihan sudah terpakai. Batalkan salah satu pilihan dari detail peserta untuk memilih lagi."}
              </p>
            )}
          </section>
        </div>
      )}
      <Modal open={confirmReset} onClose={() => { if (!busy) setConfirmReset(false); }}
        title="Batalkan pilihan?" subtitle={participant ? `Suara Anda untuk ${participant.name} akan dibatalkan dan satu tempat pilihan tersedia kembali.` : undefined}>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirmReset(false)}>Kembali</Button>
          <Button variant="danger" loading={busy} onClick={() => void save("reset")}>Ya, batalkan</Button>
        </div>
      </Modal>
    </main>
  );
}
