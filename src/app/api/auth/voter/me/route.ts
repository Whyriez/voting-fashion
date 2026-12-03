import { NextResponse } from "next/server";
import { getVoterSession } from "@/lib/voter-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const voter = await getVoterSession();
  if (!voter) {
    return NextResponse.json(
      { error: "Belum masuk sebagai pemilih." },
      { status: 401 }
    );
  }
  return NextResponse.json({ voter });
}
