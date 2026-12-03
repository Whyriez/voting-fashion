import { NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { buildCsvDocument } from "@/lib/csv";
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

  const headers = [
    "No Urut",
    "Nama Peserta",
    "Kategori",
    "Nama Busana",
    "URL Foto",
    "Aktif",
  ];

  const rows = participants.map((p) => [
    p.orderNo,
    p.name,
    p.category ?? "",
    p.outfitTitle ?? "",
    p.photoUrl ?? "",
    p.isActive ? "Ya" : "Tidak",
  ]);

  const csvBody = buildCsvDocument(headers, rows);

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="daftar-peserta-fashion-show.csv"',
      "Cache-Control": "no-store",
    },
  });
}
