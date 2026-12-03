import { NextResponse } from "next/server";
import { getOperatorSession, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const operator = await getOperatorSession();
  if (!operator) {
    return unauthorizedResponse();
  }
  return NextResponse.json(operator);
}
