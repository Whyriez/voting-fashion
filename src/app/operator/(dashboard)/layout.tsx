import React from "react";
import { requireOperatorOrRedirect } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME, resolveEventName } from "@/lib/event-brand.mjs";
import { OperatorShell } from "@/components/operator/OperatorShell";

export const dynamic = "force-dynamic";

export default async function OperatorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const operator = await requireOperatorOrRedirect();

  const eventSetting = await prisma.eventSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      eventName: DEFAULT_EVENT_NAME,
      eventSubtitle: "Berikan penilaian Anda untuk setiap peserta",
      votingOpen: false,
      allowEditVote: true,
      maxRating: 10,
      pointBudget: 200,
    },
  });

  return (
    <OperatorShell
      operator={operator}
      initialEventName={resolveEventName(eventSetting.eventName)}
      initialVotingOpen={eventSetting.votingOpen}
    >
      {children}
    </OperatorShell>
  );
}
