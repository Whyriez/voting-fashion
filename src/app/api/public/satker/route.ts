import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME, resolveEventName } from "@/lib/event-brand.mjs";
import { evaluateRegistrationWindow } from "@/lib/registration";

export const dynamic = "force-dynamic";

export async function GET() {
  const [eventSetting, satkers] = await Promise.all([
    prisma.eventSetting.upsert({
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
        registrationOpen: true,
      },
      select: {
        eventName: true,
        eventSubtitle: true,
        registrationOpen: true,
        registrationStartAt: true,
        registrationEndAt: true,
      },
    }),
    prisma.satker.findMany({
      where: { isActive: true },
      orderBy: [{ code: "asc" }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
      },
    }),
  ]);

  return NextResponse.json(
    {
      event: {
        eventName: resolveEventName(eventSetting.eventName),
        eventSubtitle: eventSetting.eventSubtitle,
      },
      registration: evaluateRegistrationWindow(eventSetting),
      satkers,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
