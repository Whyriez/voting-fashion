import { NextRequest, NextResponse } from "next/server";
import { verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { voterLoginSchema } from "@/lib/validators";
import { setVoterSessionCookie, signVoterToken } from "@/lib/voter-auth";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`voter-login:${ip}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login. Silakan coba lagi dalam ${rate.retryAfterSeconds} detik.`,
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = voterLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data login tidak valid." },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;

    const voter = await prisma.voter.findUnique({
      where: { username },
      select: {
        id: true,
        name: true,
        username: true,
        passwordHash: true,
        satkerId: true,
        satker: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
    });

    if (!voter) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, voter.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const userAgent = request.headers.get("user-agent")?.slice(0, 250) ?? undefined;
    await prisma.voter.update({
      where: { id: voter.id },
      data: { userAgent },
    });

    const token = await signVoterToken({
      sub: voter.id,
      username: voter.username,
      name: voter.name,
      satkerId: voter.satkerId,
    });

    const response = NextResponse.json({
      voter: {
        id: voter.id,
        name: voter.name,
        username: voter.username,
        satkerId: voter.satkerId,
        satker: voter.satker,
      },
    });
    setVoterSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error("Voter login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat masuk. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
