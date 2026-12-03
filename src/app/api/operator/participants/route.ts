import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { participantCreateSchema } from "@/lib/validators";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const participants = await prisma.participant.findMany({
    orderBy: [{ orderNo: "asc" }, { createdAt: "asc" }],
    omit: { photoUrl: true },
  });

  return NextResponse.json({ participants });
}

export async function POST(request: NextRequest) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = participantCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data peserta tidak valid." },
      { status: 400 }
    );
  }

  try {
    const participant = await prisma.$transaction(async (tx) => {
      if (parsed.data.isOnStage) {
        await tx.participant.updateMany({
          where: { isOnStage: true },
          data: { isOnStage: false },
        });
      }

      return tx.participant.create({
        omit: { photoUrl: true },
        data: {
          orderNo: parsed.data.orderNo,
          name: parsed.data.name,
          category: parsed.data.category,
          outfitTitle: parsed.data.outfitTitle,
          isActive: parsed.data.isActive,
          isOnStage: parsed.data.isOnStage,
        },
      });
    });

    return NextResponse.json({ participant }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: `Nomor urut #${parsed.data.orderNo} sudah dipakai peserta lain.` },
        { status: 409 }
      );
    }
    console.error("Create participant error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan peserta." },
      { status: 500 }
    );
  }
}
