import { Sparkle } from "lucide-react";

export function RunwayMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--action-primary)] text-[var(--runway-gold)] ${className}`}
      aria-hidden="true"
    >
      <Sparkle className="size-[1.1rem]" strokeWidth={1.5} />
    </span>
  );
}
