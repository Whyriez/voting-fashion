import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { ParticipantAvatar } from "@/components/voter/ParticipantAvatar";

export interface PublicParticipantSummary {
  id: string;
  orderNo: number;
  name: string;
  category: string | null;
  outfitTitle: string | null;
  photoUrl: string | null;
  isOnStage: boolean;
  myPoints: number;
  hasVoted: boolean;
}

export function ParticipantCard({
  participant,
  href,
}: {
  participant: PublicParticipantSummary;
  href: string;
}) {
  const orderText = String(participant.orderNo).padStart(2, "0");
  const hasPoints = participant.myPoints > 0;

  return (
    <Link
      href={href}
      className={`card-interactive group grid h-full min-w-0 grid-cols-[5.25rem_minmax(0,1fr)] overflow-hidden rounded-xl border bg-surface hover:border-gold sm:grid-cols-1 sm:grid-rows-[auto_1fr] sm:rounded-2xl ${participant.isOnStage ? "border-gold ring-1 ring-gold/20" : "border-hairline"}`}
    >
      <div className="relative min-h-[8.5rem] overflow-hidden bg-subtle sm:aspect-[4/3]">
        <ParticipantAvatar
          name={participant.name}
          photoUrl={participant.photoUrl}
          sizeClass="absolute inset-0 size-full"
          roundedClass="rounded-none border-0"
          editorial
        />
        <span className="absolute left-1.5 top-1.5 rounded-md bg-action px-2 py-1 text-[10px] font-bold tracking-wider text-white sm:left-3 sm:top-3 sm:px-2.5 sm:py-1.5 sm:text-xs">
          #{orderText}
        </span>
      </div>
      <div className="flex min-w-0 flex-col p-3 sm:p-4">
        {participant.isOnStage && (
          <span className="mb-1.5 inline-flex items-center gap-2 text-[11px] font-bold text-gold">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="animate-live-beacon absolute inline-flex size-full rounded-full bg-gold" />
              <span className="relative inline-flex size-2 rounded-full bg-gold" />
            </span>
            Sedang tampil
          </span>
        )}
        <h3
          title={participant.name}
          className="line-clamp-2 text-[1.08rem] font-semibold leading-tight tracking-[-0.026em] sm:text-xl"
        >
          {participant.name}
        </h3>
        {(participant.outfitTitle || participant.category) && (
          <p
            title={[participant.outfitTitle, participant.category].filter(Boolean).join(" • ")}
            className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted [overflow-wrap:anywhere]"
          >
            {[participant.outfitTitle, participant.category]
              .filter(Boolean)
              .join(" • ")}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-1.5 pt-2.5 sm:pt-4">
          <span
            className={`inline-flex min-w-0 items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold leading-tight ${
              hasPoints ? "bg-success-soft text-success" : "bg-subtle text-muted"
            }`}
          >
            {hasPoints && <Check className="size-3 shrink-0" />}
            {hasPoints ? `${participant.myPoints} poin Anda` : "Lihat penilaian"}
          </span>
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-hairline text-action transition-all duration-200 group-hover:border-action group-hover:bg-action group-hover:text-white">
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
