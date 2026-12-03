import type { Metadata } from "next";
import { LeaderboardStage } from "@/components/operator/LeaderboardStage";
import { requireOperatorOrRedirect } from "@/lib/auth";
import { DEFAULT_EVENT_NAME, resolveEventName } from "@/lib/event-brand.mjs";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: `Panggung Pengumuman | ${DEFAULT_EVENT_NAME}`,
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function LeaderboardStagePage() {
  await requireOperatorOrRedirect();
  const event = await prisma.eventSetting.findUnique({
    where: { id: 1 },
    select: { eventName: true },
  });

  return <LeaderboardStage eventName={resolveEventName(event?.eventName)} />;
}
