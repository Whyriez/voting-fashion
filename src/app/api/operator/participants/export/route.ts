import { NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { buildParticipantsExcelBuffer } from "@/lib/excel";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const participants = await prisma.participant.findMany({
    orderBy: [{ orderNo: "asc" }],
    select: {
      orderNo: true,
      name: true,
      category: true,
      outfitTitle: true,
      photoUrl: true,
      isActive: true,
    },
  });

  const buffer = await buildParticipantsExcelBuffer(
    participants.map((p) => ({
      orderNo: p.orderNo,
      name: p.name,
      category: p.category ?? "",
      outfitTitle: p.outfitTitle ?? "",
      photoUrl: p.photoUrl ?? "",
      isActiveLabel: p.isActive ? "Ya" : "Tidak",
    }))
  );

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="daftar-peserta-fashion-show.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
