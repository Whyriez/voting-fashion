import type { Metadata } from "next";
import { LeaderboardStage } from "@/components/operator/LeaderboardStage";
import { requireOperatorOrRedirect } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Panggung Pengumuman | Fashion Show",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function LeaderboardStagePage() {
  await requireOperatorOrRedirect();
  const event = await prisma.eventSetting.findUnique({
    where: { id: 1 },
    select: { eventName: true },
  });

  return <LeaderboardStage eventName={event?.eventName ?? "Fashion Show"} />;
}
