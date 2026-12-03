import { NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { buildCsvDocument } from "@/lib/csv";
import { getOperatorLeaderboardData } from "@/lib/leaderboard-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { rankings, criteria } = await getOperatorLeaderboardData();
  return new NextResponse(buildCsvDocument(
    ["Peringkat", "Status Seri", "No Urut", "Nama Peserta", "Kategori",
      ...criteria.map((criterion) => criterion.name), "Jumlah Penilai", "Skor Berbobot"],
    rankings.map((row) => [
      row.hasVotes ? row.rank : "", row.isTied ? "SERI" : "",
      row.orderNo, row.name, row.category,
      ...criteria.map((criterion) => row.criterionTotals[criterion.id] ?? 0),
      row.totalVoters, row.weightedTotalScore.toFixed(2),
    ]),
  ), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="peringkat-peragaan-busana-bps.csv"',
      "Cache-Control": "no-store",
    },
  });
}
