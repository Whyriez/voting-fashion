import { NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { buildCsvDocument } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const headers = [
    "No Urut",
    "Nama Peserta",
    "Kategori",
    "Nama Busana",
    "URL Foto",
    "Aktif",
  ];

  const sampleRows = [
    [1, "Alya Putri", "BPS Provinsi", "Kain Karawo Kontemporer", "", "Ya"],
    [2, "Raka Pratama", "BPS Kabupaten/Kota", "Tenun Modern Monokrom", "", "Ya"],
  ];

  const csvBody = buildCsvDocument(headers, sampleRows);

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="template-peserta-fashion-show.csv"',
      "Cache-Control": "no-store",
    },
  });
}
