import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME } from "@/lib/event-brand.mjs";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createVoteSubmitSchema } from "@/lib/validators";
import { getVoterSession } from "@/lib/voter-auth";

class VoteEditLockedError extends Error {
  constructor() {
    super("EDIT_LOCKED");
  }
}

class InsufficientPointsError extends Error {
  availableHere: number;
  constructor(availableHere: number) {
    super(
      `Saldo poin tidak mencukupi. Sisa poin Anda saat ini hanya ${availableHere} poin.`
    );
    this.availableHere = availableHere;
  }
}

export async function POST(request: NextRequest) {
  try {
    const voter = await getVoterSession();
    if (!voter) {
      return NextResponse.json(
        {
          error:
            "Silakan masuk dengan akun Anda terlebih dahulu untuk memberi poin.",
        },
        { status: 401 }
      );
    }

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
        registrationOpen: true,
      },
      select: {
        votingOpen: true,
        allowEditVote: true,
        maxRating: true,
        pointBudget: true,
      },
    });

    if (!eventSetting.votingOpen) {
      return NextResponse.json(
        { error: "Sesi voting saat ini sedang ditutup." },
        { status: 403 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`vote-submit:${ip}:${voter.id}`, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan dalam waktu singkat. Coba lagi dalam ${rate.retryAfterSeconds} detik.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createVoteSubmitSchema(eventSetting.maxRating).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data penilaian tidak valid." },
        { status: 400 }
      );
    }

    const { participantId, ratings, deviceHash } = parsed.data;

    const [participant, activeCriteria] = await Promise.all([
      prisma.participant.findFirst({
        where: { id: participantId, isActive: true },
        select: { id: true },
      }),
      prisma.criterion.findMany({
        where: { isActive: true },
        select: { id: true },
      }),
    ]);

    if (!participant) {
      return NextResponse.json(
        { error: "Peserta tidak ditemukan atau tidak aktif." },
        { status: 404 }
      );
    }

    if (activeCriteria.length === 0) {
      return NextResponse.json(
        { error: "Belum ada aspek penilaian yang aktif." },
        { status: 400 }
      );
    }

    const activeIds = new Set(activeCriteria.map((c) => c.id));
    const activeIdList = Array.from(activeIds);
    const submittedMap = new Map<string, number>();

    for (const item of ratings) {
      if (!activeIds.has(item.criterionId)) {
        return NextResponse.json(
          { error: "Terdapat aspek penilaian yang sudah tidak aktif." },
          { status: 400 }
        );
      }
      if (submittedMap.has(item.criterionId)) {
        return NextResponse.json(
          { error: "Terdapat duplikasi aspek penilaian." },
          { status: 400 }
        );
      }
      if (item.rating < 0 || item.rating > eventSetting.maxRating) {
        return NextResponse.json(
          {
            error: `Poin harus berada di antara 0 sampai ${eventSetting.maxRating}.`,
          },
          { status: 400 }
        );
      }
      submittedMap.set(item.criterionId, item.rating);
    }

    if (submittedMap.size !== activeIds.size) {
      return NextResponse.json(
        { error: "Semua aspek penilaian aktif wajib dikirim." },
        { status: 400 }
      );
    }

    const incomingTotal = Array.from(submittedMap.values()).reduce(
      (acc, val) => acc + val,
      0
    );

    const rawUa = request.headers.get("user-agent")?.slice(0, 180) ?? "";
    const safeDevice = deviceHash ? deviceHash.slice(0, 64) : "";
    const userAgent =
      [rawUa, safeDevice ? `dev:${safeDevice}` : ""]
        .filter(Boolean)
        .join(" | ")
        .slice(0, 250) || undefined;

    const walletResult = await prisma.$transaction(async (tx) => {
      if (userAgent) {
        await tx.voter.update({
          where: { id: voter.id },
          data: { userAgent },
        });
      }

      const existingHereScores = await tx.score.findMany({
        where: {
          voterId: voter.id,
          participantId: participant.id,
          criterionId: { in: activeIdList },
        },
        select: { rating: true },
      });

      const existingPointsHere = existingHereScores.reduce(
        (acc, row) => acc + row.rating,
        0
      );

      if (existingPointsHere > 0 && !eventSetting.allowEditVote) {
        throw new VoteEditLockedError();
      }

      const otherScores = await tx.score.findMany({
        where: {
          voterId: voter.id,
          participantId: { not: participant.id },
          participant: { isActive: true },
          criterionId: { in: activeIdList },
        },
        select: { rating: true },
      });

      const usedOnOthers = otherScores.reduce((acc, row) => acc + row.rating, 0);
      const availableHere = Math.max(0, eventSetting.pointBudget - usedOnOthers);

      if (usedOnOthers + incomingTotal > eventSetting.pointBudget) {
        throw new InsufficientPointsError(availableHere);
      }

      if (incomingTotal === 0) {
        await tx.score.deleteMany({
          where: {
            voterId: voter.id,
            participantId: participant.id,
          },
        });
      } else {
        for (const [criterionId, rating] of submittedMap.entries()) {
          await tx.score.upsert({
            where: {
              voterId_participantId_criterionId: {
                voterId: voter.id,
                participantId: participant.id,
                criterionId,
              },
            },
            update: {
              rating,
            },
            create: {
              voterId: voter.id,
              participantId: participant.id,
              criterionId,
              rating,
            },
          });
        }
      }

      const usedPoints = usedOnOthers + incomingTotal;
      const remainingPoints = Math.max(0, eventSetting.pointBudget - usedPoints);

      return {
        pointBudget: eventSetting.pointBudget,
        usedPoints,
        remainingPoints,
      };
    });

    return NextResponse.json({
      success: true,
      message:
        incomingTotal === 0
          ? "Semua poin peserta ditarik kembali ke dompet"
          : "Alokasi poin berhasil disimpan",
      wallet: walletResult,
      myPoints: incomingTotal,
    });
  } catch (error) {
    if (error instanceof VoteEditLockedError) {
      return NextResponse.json(
        {
          error:
            "Anda sudah menilai peserta ini dan perubahan poin tidak diizinkan.",
        },
        { status: 409 }
      );
    }
    if (error instanceof InsufficientPointsError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Submit vote error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan alokasi poin. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
