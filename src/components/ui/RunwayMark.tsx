export function RunwayMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-hairline bg-white p-1.5 shadow-2xs ${className}`}
      aria-label="Logo BPS"
    >
      <img
        src="/images/logo-bps.svg"
        alt="Logo BPS"
        className="h-full w-full object-contain"
      />
    </span>
  );
}
