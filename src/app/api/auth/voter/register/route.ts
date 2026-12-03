import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEFAULT_EVENT_NAME } from "@/lib/event-brand.mjs";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { evaluateRegistrationWindow } from "@/lib/registration";
import { voterRegisterSchema } from "@/lib/validators";
import { setVoterSessionCookie, signVoterToken } from "@/lib/voter-auth";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`voter-register:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan pendaftaran. Silakan coba lagi dalam ${rate.retryAfterSeconds} detik.`,
        },
        { status: 429 }
      );
    }

    const eventSetting = await prisma.eventSetting.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        eventName: DEFAULT_EVENT_NAME,
        eventSubtitle: "Berikan penilaian Anda untuk setiap peserta",
        votingOpen: false,
        allowEditVote: true,
        maxRating: 10,
        pointBudget: 200,
        registrationOpen: true,
      },
      select: {
        registrationOpen: true,
        registrationStartAt: true,
        registrationEndAt: true,
      },
    });

    const regStatus = evaluateRegistrationWindow(eventSetting);
    if (!regStatus.canRegister) {
      return NextResponse.json({ error: regStatus.message }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = voterRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pendaftaran tidak valid." },
        { status: 400 }
      );
    }

    const { name, username, satkerId, password } = parsed.data;

    const satker = await prisma.satker.findFirst({
      where: { id: satkerId, isActive: true },
      select: { id: true, code: true, name: true },
    });

    if (!satker) {
      return NextResponse.json(
        { error: "Satuan kerja yang dipilih tidak tersedia atau tidak aktif." },
        { status: 400 }
      );
    }

    const existing = await prisma.voter.findUnique({
      where: { username },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Username sudah digunakan. Silakan pilih username lain." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const userAgent = request.headers.get("user-agent")?.slice(0, 250) ?? null;

    const created = await prisma.voter.create({
      data: {
        name,
        username,
        passwordHash,
        satkerId: satker.id,
        userAgent,
      },
      select: {
        id: true,
        name: true,
        username: true,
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

    const token = await signVoterToken({
      sub: created.id,
      username: created.username,
      name: created.name,
      satkerId: created.satkerId,
    });

    const response = NextResponse.json({ voter: created }, { status: 201 });
    setVoterSessionCookie(response, token);
    return response;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Username sudah digunakan. Silakan pilih username lain." },
        { status: 409 }
      );
    }
    console.error("Voter register error:", error);
    return NextResponse.json(
      { error: "Gagal mendaftarkan akun. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
