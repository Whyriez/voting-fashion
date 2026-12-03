import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MAX_FAVORITES } from "@/lib/favorite-votes";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getVoterSession } from "@/lib/voter-auth";

const participantIdSchema = z.string().trim().min(1).max(120);
const voteInput = z.discriminatedUnion("action", [
  z.object({
    participantId: participantIdSchema,
    action: z.literal("select"),
    ratings: z.array(z.object({
      criterionId: z.string().trim().min(1).max(120),
      rating: z.number().int().min(1),
    }).strict()).min(1),
  }).strict(),
  z.object({ participantId: participantIdSchema, action: z.literal("reset") }).strict(),
]);

export async function POST(request: NextRequest) {
  const voter = await getVoterSession();
  if (!voter) return NextResponse.json({ error: "Masuk untuk memilih peserta." }, { status: 401 });

  const rate = checkRateLimit(`vote-submit:${getClientIp(request)}:${voter.id}`, 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Tunggu ${rate.retryAfterSeconds} detik lalu coba lagi.` },
      { status: 429 },
    );
  }

  const parsed = voteInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pilihan tidak valid." }, { status: 400 });

  const command = parsed.data;
  const { participantId } = command;
  const key = { voterId: voter.id, participantId };
  for (let attempt = 0; attempt <= MAX_FAVORITES; attempt += 1) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const setting = await tx.eventSetting.findUnique({
          where: { id: 1 }, select: { votingOpen: true, maxRating: true },
        });
        if (!setting?.votingOpen) {
          return { status: 403, error: "Sesi voting sedang ditutup." };
        }

        if (command.action === "reset") {
          await tx.favoriteVote.deleteMany({ where: key });
          return { status: 200, hasVoted: false };
        }

        const choices = await tx.favoriteVote.findMany({
          where: { voterId: voter.id }, select: { slot: true, participantId: true },
        });
        const existing = choices.find((choice) => choice.participantId === participantId);
        const slot = existing?.slot ?? Array.from({ length: MAX_FAVORITES }, (_, index) => index + 1)
          .find((candidate) => !choices.some((choice) => choice.slot === candidate));
        if (slot === undefined) {
          return {
            status: 409,
            error: "Ketiga pilihan sudah terpakai. Batalkan salah satu pilihan dari detail peserta.",
          };
        }

        const [participant, criteria] = await Promise.all([
          tx.participant.findFirst({
            where: { id: participantId, isActive: true }, select: { id: true },
          }),
          tx.criterion.findMany({ where: { isActive: true }, select: { id: true } }),
        ]);
        if (!participant) return { status: 404, error: "Peserta tidak tersedia untuk voting." };

        const { ratings } = command;
        const activeIds = new Set(criteria.map((criterion) => criterion.id));
        const submittedIds = new Set(ratings.map((item) => item.criterionId));
        if (activeIds.size === 0) return { status: 409, error: "Panitia belum mengaktifkan aspek penilaian." };
        if (ratings.length !== activeIds.size || submittedIds.size !== ratings.length ||
            ratings.some((item) => !activeIds.has(item.criterionId) || item.rating > setting.maxRating)) {
          return { status: 400, error: "Beri bintang pada setiap aspek aktif sesuai skala yang tersedia." };
        }

        if (!existing) await tx.favoriteVote.create({ data: { ...key, slot } });
        await tx.favoriteRating.deleteMany({ where: { ...key, criterionId: { in: [...activeIds] } } });
        await tx.favoriteRating.createMany({ data: ratings.map((item) => ({ ...key, ...item })) });
        return { status: 200, hasVoted: true };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      return result.status === 200
        ? NextResponse.json({ hasVoted: result.hasVoted })
        : NextResponse.json({ error: result.error }, { status: result.status });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === "P2002" || error.code === "P2034")) continue;
      console.error("Save favorite vote failed", error);
      return NextResponse.json({ error: "Gagal menyimpan pilihan. Coba lagi." }, { status: 500 });
    }
  }
  return NextResponse.json({ error: "Pilihan berubah di tab lain. Muat ulang lalu coba lagi." }, { status: 409 });
}
