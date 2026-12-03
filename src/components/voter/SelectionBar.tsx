"use client";

import { Check, LogOut } from "lucide-react";
import { RunwayMark } from "@/components/ui/RunwayMark";

export function SelectionBar({ voter, used, limit, onLogout, loggingOut }: {
  voter: { name: string; satkerName: string };
  used: number;
  limit: number;
  onLogout: () => void;
  loggingOut: boolean;
}) {
  return (
    <div className="sticky top-0 z-30 border-b border-hairline bg-surface">
      <div className="editorial-shell flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <RunwayMark />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{voter.name}</p>
            <p className="truncate text-[11px] text-muted">{voter.satkerName}</p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-sage px-2.5 py-2 text-xs font-semibold text-action">
            <Check className="size-3.5" /> {used} / {limit} pilihan
          </span>
          <button className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-hairline px-2.5 text-xs font-semibold text-muted hover:text-action disabled:opacity-50"
            type="button" disabled={loggingOut} onClick={onLogout}>
            <LogOut className="size-3.5" /> Keluar
          </button>
        </div>
      </div>
    </div>
  );
}
