import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { satkerCreateSchema } from "@/lib/validators";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const satkers = await prisma.satker.findMany({
    orderBy: [{ code: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: { voters: true },
      },
    },
  });

  return NextResponse.json({ satkers });
}

export async function POST(request: NextRequest) {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const body = await request.json().catch(() => null);
  const parsed = satkerCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data satuan kerja tidak valid." },
      { status: 400 }
    );
  }

  try {
    const satker = await prisma.satker.create({
      data: {
        code: parsed.data.code,
        name: parsed.data.name,
        isActive: parsed.data.isActive,
      },
      include: {
        _count: {
          select: { voters: true },
        },
      },
    });

    return NextResponse.json({ satker }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Kode atau nama satuan kerja sudah terdaftar." },
        { status: 409 }
      );
    }
    console.error("Create satker error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan satuan kerja." },
      { status: 500 }
    );
  }
}
