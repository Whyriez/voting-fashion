import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { satkerUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = satkerUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data pembaruan tidak valid." },
      { status: 400 }
    );
  }

  const existing = await prisma.satker.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "Satuan kerja tidak ditemukan." },
      { status: 404 }
    );
  }

  try {
    const updated = await prisma.satker.update({
      where: { id },
      data: parsed.data,
      include: {
        _count: {
          select: { voters: true },
        },
      },
    });

    return NextResponse.json({ satker: updated });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Kode atau nama satuan kerja sudah digunakan." },
        { status: 409 }
      );
    }
    console.error("Update satker error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui satuan kerja." },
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
  const existing = await prisma.satker.findUnique({
    where: { id },
    include: {
      _count: {
        select: { voters: true },
      },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Satuan kerja tidak ditemukan." },
      { status: 404 }
    );
  }

  if (existing._count.voters > 0) {
    return NextResponse.json(
      {
        error: `Satuan kerja ini masih memiliki ${existing._count.voters} akun terdaftar. Nonaktifkan saja bila tidak ingin ditampilkan di formulir pendaftaran.`,
      },
      { status: 409 }
    );
  }

  await prisma.satker.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
