import React from "react";
import { Lock } from "lucide-react";

interface VotingStatusBannerProps {
  votingOpen: boolean;
}

export function VotingStatusBanner({ votingOpen }: VotingStatusBannerProps) {
  if (votingOpen) return null;

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-2xl border border-[var(--status-danger)]/25 bg-[var(--status-danger-soft)] px-4 py-3.5 text-sm text-[var(--status-danger)]"
    >
      <Lock className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-bold">Voting ditutup</p>
        <p className="mt-0.5 text-xs opacity-90">
          Pengiriman dan perubahan poin sedang dikunci panitia.
        </p>
      </div>
    </div>
  );
}
