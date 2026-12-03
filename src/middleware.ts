import { NextRequest, NextResponse } from "next/server";
import { OPERATOR_COOKIE_NAME, verifyOperatorToken } from "@/lib/session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(OPERATOR_COOKIE_NAME)?.value;
  const session = await verifyOperatorToken(token);

  if (pathname === "/operator/login") {
    if (session) {
      return NextResponse.redirect(new URL("/operator/leaderboard", request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/operator")) {
    if (!session) {
      return NextResponse.json(
        { error: "Tidak terautentikasi. Silakan login sebagai operator." },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/operator")) {
    if (!session) {
      const loginUrl = new URL("/operator/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/operator/:path*", "/api/operator/:path*"],
};
