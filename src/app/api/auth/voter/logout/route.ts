import { NextResponse } from "next/server";
import { clearVoterSessionCookie } from "@/lib/voter-auth";

export async function POST() {
  const response = NextResponse.json({ success: true });
  clearVoterSessionCookie(response);
  return response;
}
