import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  VOTER_COOKIE_NAME,
  VOTER_SESSION_MAX_AGE,
  signVoterToken,
  verifyVoterToken,
} from "@/lib/session";

export { VOTER_COOKIE_NAME, signVoterToken, verifyVoterToken };

export interface AuthenticatedVoter {
  id: string;
  name: string;
  username: string;
  satkerId: string;
  satker: {
    id: string;
    code: string | null;
    name: string;
  };
}

export function setVoterSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(VOTER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: VOTER_SESSION_MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearVoterSessionCookie(response: NextResponse): void {
  response.cookies.set(VOTER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}

/**
 * Reads and verifies the voter_session HttpOnly JWT cookie against the database.
 */
export async function getVoterSession(): Promise<AuthenticatedVoter | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(VOTER_COOKIE_NAME)?.value;
  const payload = await verifyVoterToken(token);
  if (!payload) return null;

  const voter = await prisma.voter.findUnique({
    where: { id: payload.sub },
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

  return voter;
}
