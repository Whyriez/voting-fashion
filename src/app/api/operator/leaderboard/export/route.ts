import { NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { buildCsvDocument } from "@/lib/csv";
import { getOperatorLeaderboardData } from "@/lib/leaderboard-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const { rankings } = await getOperatorLeaderboardData();
  return new NextResponse(buildCsvDocument(
    ["Peringkat", "Status Seri", "No Urut", "Nama Peserta", "Kategori", "Jumlah Suara"],
    rankings.map((row) => [
      row.hasVotes ? row.rank : "", row.isTied ? "SERI" : "",
      row.orderNo, row.name, row.category, row.voteCount,
    ]),
  ), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="peringkat-peragaan-busana-bps.csv"',
      "Cache-Control": "no-store",
    },
  });
}
