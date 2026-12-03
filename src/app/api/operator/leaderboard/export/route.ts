import { NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { buildCsvDocument } from "@/lib/csv";
import { getOperatorLeaderboardData } from "@/lib/leaderboard-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const data = await getOperatorLeaderboardData();

  const headers = [
    "Peringkat",
    "Status Seri",
    "No Urut",
    "Nama Peserta",
    "Kategori",
    ...data.criteria.map(
      (c) => `${c.name} (${Math.round(c.normalizedWeight * 100)}%)`
    ),
    "Jumlah Penilai",
    "Jumlah Nilai Sempurna",
    "Total Poin Mentah",
    "Skor Akhir (Berbobot)",
  ];

  const rows = data.rankings.map((row) => [
    row.rank,
    row.isTied ? "SERI" : "-",
    row.orderNo,
    row.name,
    row.category ?? "-",
    ...data.criteria.map((c) => row.criterionTotals[c.id] ?? 0),
    row.totalVoters,
    row.maxRatingCount,
    row.totalRawPoints,
    row.weightedTotalScore.toFixed(2),
  ]);

  const csvBody = buildCsvDocument(headers, rows);

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="peringkat-fashion-show.csv"',
      "Cache-Control": "no-store",
    },
  });
}
