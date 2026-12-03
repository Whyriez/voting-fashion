import { NextResponse } from "next/server";
import { clearOperatorSessionCookie } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json({ success: true });
  clearOperatorSessionCookie(response);
  return response;
}
