import type { Metadata } from "next";
import { LeaderboardControlClient } from "@/components/operator/LeaderboardControlClient";
import { requireOperatorOrRedirect } from "@/lib/auth";
import { DEFAULT_EVENT_NAME, resolveEventName } from "@/lib/event-brand.mjs";
import { getOperatorLeaderboardData } from "@/lib/leaderboard-data";
import { prisma } from "@/lib/prisma";
import { getStageState } from "@/lib/stage-store";

export const metadata: Metadata = {
  title: `Kontrol Panggung | ${DEFAULT_EVENT_NAME}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function LeaderboardControlPage() {
  await requireOperatorOrRedirect();

  const [event, leaderboard] = await Promise.all([
    prisma.eventSetting.findUnique({
      where: { id: 1 },
      select: { eventName: true },
    }),
    getOperatorLeaderboardData(),
  ]);

  const initialState = {
    ...getStageState(),
    serverNow: Date.now(),
  };

  const initialVotedCount = leaderboard.rankings.filter((p) => p.hasVotes).length;

  return (
    <LeaderboardControlClient
      eventName={resolveEventName(event?.eventName)}
      initialState={initialState}
      initialVotedCount={initialVotedCount}
      initialVotingOpen={leaderboard.summary.votingOpen}
    />
  );
}
