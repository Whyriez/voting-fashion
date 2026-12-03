import Link from "next/link";
import { ArrowUpRight, Check, Lock } from "lucide-react";

export interface PublicParticipantSummary {
  id: string;
  orderNo: number;
  name: string;
  category: string | null;
  outfitTitle: string | null;
  isOnStage: boolean;
  isActive: boolean;
  hasVoted: boolean;
}

export function ParticipantCard({
  participant,
  href,
  locked,
}: {
  participant: PublicParticipantSummary;
  href: string;
  locked: boolean;
}) {
  const orderText = String(participant.orderNo).padStart(2, "0");
  const chosen = participant.hasVoted;
  const isLocked = locked && !chosen;
  const metaText = [participant.outfitTitle, participant.category]
    .filter(Boolean)
    .join(" • ");

  return (
    <Link
      href={href}
      data-locked={isLocked}
      className={`card-interactive group flex h-full min-w-0 flex-col rounded-2xl border bg-surface p-4 hover:border-gold data-[locked=true]:bg-[#3d4a41] sm:p-5 ${
        participant.isOnStage ? "border-gold ring-1 ring-gold/25" : "border-hairline data-[locked=true]:border-[#536458]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="tabular-nums rounded-lg bg-action px-2.5 py-1 text-xs font-bold tracking-wider text-white group-data-[locked=true]:bg-white/15">
          #{orderText}
        </span>

        {participant.isOnStage && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-2.5 py-1 text-[11px] font-bold text-gold">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="animate-live-beacon absolute inline-flex size-full rounded-full bg-gold" />
              <span className="relative inline-flex size-2 rounded-full bg-gold" />
            </span>
            Sedang tampil
          </span>
        )}
      </div>

      <h3
        title={participant.name}
        className="font-editorial mt-3.5 line-clamp-2 text-lg font-semibold leading-snug tracking-[-0.02em] text-ink group-data-[locked=true]:text-[#fffdf6] sm:text-xl"
      >
        {participant.name}
      </h3>

      {metaText && (
        <p
          title={metaText}
          className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted [overflow-wrap:anywhere] group-data-[locked=true]:text-[#dce5d9]"
        >
          {metaText}
        </p>
      )}

      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2 border-t border-hairline/75 pt-3.5 group-data-[locked=true]:border-white/20">
          <span
            className={`inline-flex min-w-0 items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold leading-tight ${
              chosen ? "bg-success-soft text-success" : "bg-subtle text-muted group-data-[locked=true]:bg-[#232f27] group-data-[locked=true]:text-[#f5f8f1]"
            }`}
          >
            {chosen && <Check className="size-3 shrink-0" aria-hidden="true" />}
            {isLocked && <Lock className="size-3 shrink-0" aria-hidden="true" />}
            {chosen ? (participant.isActive ? "Pilihan Anda" : "Dipilih · Tidak aktif") : isLocked ? "Terkunci" : "Lihat peserta"}
          </span>
          <span className={`grid size-8 shrink-0 place-items-center rounded-full border transition-all duration-200 ${
            isLocked
              ? "border-white/25 text-[#e2ebdf] group-hover:border-white/45 group-hover:bg-white/10"
              : "border-hairline text-action group-hover:border-action group-hover:bg-action group-hover:text-white"
          }`}>
            <ArrowUpRight
              className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}
