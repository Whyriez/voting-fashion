import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { participantUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = participantUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data pembaruan peserta tidak valid." },
      { status: 400 }
    );
  }

  const existing = await prisma.participant.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Peserta tidak ditemukan." }, { status: 404 });
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.data.isOnStage === true) {
        await tx.participant.updateMany({
          where: { id: { not: id }, isOnStage: true },
          data: { isOnStage: false },
        });
      }

      return tx.participant.update({
        where: { id },
        data: parsed.data,
        omit: { photoUrl: true },
      });
    });

    return NextResponse.json({ participant: updated });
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
    console.error("Update participant error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data peserta." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { id } = await context.params;
  const existing = await prisma.participant.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Peserta tidak ditemukan." }, { status: 404 });
  }

  await prisma.participant.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
