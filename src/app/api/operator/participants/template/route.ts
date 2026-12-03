import { NextResponse } from "next/server";
import { requireOperator, unauthorizedResponse } from "@/lib/auth";
import { buildParticipantsExcelBuffer } from "@/lib/excel";

export const dynamic = "force-dynamic";

export async function GET() {
  const operator = await requireOperator();
  if (!operator) return unauthorizedResponse();

  const buffer = await buildParticipantsExcelBuffer([]);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="template-peserta-fashion-show.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
