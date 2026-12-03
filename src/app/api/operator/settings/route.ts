import { NextRequest, NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME, resolveEventName } from "@/lib/event-brand.mjs";
import { eventSettingsUpdateSchema } from "@/lib/validators";

async function ensureSettings() {
  return prisma.eventSetting.upsert({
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
  });
}

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const [settings, activeParticipants, activeCriteria] = await Promise.all([
    ensureSettings(),
    prisma.participant.count({ where: { isActive: true } }),
    prisma.criterion.count({ where: { isActive: true } }),
  ]);

  return NextResponse.json({
    settings: { ...settings, eventName: resolveEventName(settings.eventName) },
    counts: {
      activeParticipants,
      activeCriteria,
    },
  });
}

export async function PATCH(request: NextRequest) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = eventSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Pengaturan tidak valid." },
      { status: 400 }
    );
  }

  const current = await ensureSettings();

  if (current.votingOpen) {
    const changingBudget =
      parsed.data.pointBudget !== undefined &&
      parsed.data.pointBudget !== current.pointBudget;
    const changingScale =
      parsed.data.maxRating !== undefined &&
      parsed.data.maxRating !== current.maxRating;

    if (changingBudget || changingScale) {
      return NextResponse.json(
        {
          error:
            "Tutup sesi voting terlebih dahulu untuk mengubah skala penilaian.",
        },
        { status: 400 }
      );
    }
  }

  if (parsed.data.maxRating !== undefined && parsed.data.maxRating < current.maxRating) {
    const overNewScale = await prisma.favoriteRating.findFirst({
      where: { rating: { gt: parsed.data.maxRating } }, select: { rating: true },
    });
    if (overNewScale) {
      return NextResponse.json({ error: "Skala baru lebih rendah dari penilaian yang sudah tersimpan." }, { status: 400 });
    }
  }

  const nextStartAt =
    parsed.data.registrationStartAt !== undefined
      ? parsed.data.registrationStartAt
        ? new Date(parsed.data.registrationStartAt)
        : null
      : current.registrationStartAt;

  const nextEndAt =
    parsed.data.registrationEndAt !== undefined
      ? parsed.data.registrationEndAt
        ? new Date(parsed.data.registrationEndAt)
        : null
      : current.registrationEndAt;

  if (nextStartAt && nextEndAt && nextEndAt <= nextStartAt) {
    return NextResponse.json(
      {
        error:
          "Batas akhir registrasi harus lebih lambat dari waktu mulai registrasi.",
      },
      { status: 400 }
    );
  }

  const updated = await prisma.eventSetting.update({
    where: { id: 1 },
    data: {
      eventName: parsed.data.eventName,
      eventSubtitle: parsed.data.eventSubtitle,
      votingOpen: parsed.data.votingOpen,
      allowEditVote: parsed.data.allowEditVote,
      maxRating: parsed.data.maxRating,
      pointBudget: parsed.data.pointBudget,
      registrationOpen: parsed.data.registrationOpen,
      registrationStartAt:
        parsed.data.registrationStartAt !== undefined ? nextStartAt : undefined,
      registrationEndAt:
        parsed.data.registrationEndAt !== undefined ? nextEndAt : undefined,
    },
  });

  return NextResponse.json({ settings: { ...updated, eventName: resolveEventName(updated.eventName) } });
}
