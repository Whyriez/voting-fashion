"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Coins, LogOut } from "lucide-react";
import { RunwayMark } from "@/components/ui/RunwayMark";

interface WalletBarProps {
  pointBudget: number;
  remainingPoints: number;
  allowEditVote: boolean;
  voter?: {
    name: string;
    satkerName: string;
  } | null;
  onLogout?: () => void;
  loggingOut?: boolean;
  backHref?: string;
  backLabel?: string;
  rightBadgeText?: string;
}

export function WalletBar({
  pointBudget,
  remainingPoints,
  allowEditVote,
  voter,
  onLogout,
  loggingOut = false,
  backHref,
  backLabel = "Daftar Peserta",
  rightBadgeText,
}: WalletBarProps) {
  const safeBudget = pointBudget > 0 ? pointBudget : 1;
  const clampedRemaining = Math.max(0, Math.min(remainingPoints, safeBudget));
  const pct = Math.round((clampedRemaining / safeBudget) * 100);
  const isEmpty = clampedRemaining === 0;

  return (
    <div className="sticky top-0 z-30 border-b border-hairline bg-surface/95 backdrop-blur-sm">
      <div className="editorial-shell py-2.5 md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center md:gap-x-10">
        {(backHref || voter) && (
          <div className="mb-2 flex items-center justify-between gap-2 md:row-span-2 md:mb-0">
            {backHref ? (
              <Link
                href={backHref}
                className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ink hover:text-action"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{backLabel}</span>
              </Link>
            ) : voter ? (
              <div className="flex min-w-0 items-center gap-2.5">
                <RunwayMark />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold leading-tight">{voter.name}</p>
                  <p className="truncate text-[11px] text-muted">{voter.satkerName}</p>
                </div>
              </div>
            ) : (
              <span />
            )}

            <div className="flex shrink-0 items-center gap-2">
              {rightBadgeText && (
                <span className="tabular-nums text-xs font-semibold tracking-wider text-[var(--accent-gold)]">
                  {rightBadgeText}
                </span>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  disabled={loggingOut}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-2.5 text-xs font-semibold text-muted transition-colors hover:text-action disabled:opacity-50"
                >
                  <LogOut className="h-3 w-3" />
                  <span>{loggingOut ? "..." : "Keluar"}</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                isEmpty
                  ? "bg-amber-100 text-amber-800"
                  : "bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]"
              }`}
            >
              <Coins className="h-4 w-4" />
            </span>
            <div>
              <p className="tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                Sisa Poin:{" "}
                <span className={isEmpty ? "text-amber-700" : "text-[var(--text-primary)]"}>
                  {clampedRemaining}
                </span>{" "}
                <span className="font-normal text-[var(--text-secondary)]">
                  / {pointBudget}
                </span>
              </p>
              {isEmpty && (
                <p className="text-[11px] leading-tight text-amber-800">
                  {allowEditVote
                    ? "Saldo habis — Anda masih bisa menggeser poin dari peserta lain"
                    : "Seluruh saldo poin telah dialokasikan"}
                </p>
              )}
            </div>
          </div>

          <span className="tabular-nums text-xs font-medium text-[var(--text-secondary)]">
            {pct}%
          </span>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${
              isEmpty ? "bg-amber-500" : "bg-[var(--accent-gold)]"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
