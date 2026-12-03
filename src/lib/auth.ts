import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  OPERATOR_COOKIE_NAME,
  OPERATOR_SESSION_MAX_AGE,
  type OperatorTokenPayload,
  signOperatorToken,
  verifyOperatorToken,
} from "@/lib/session";

export { OPERATOR_COOKIE_NAME, signOperatorToken, verifyOperatorToken };

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function setOperatorSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(OPERATOR_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: OPERATOR_SESSION_MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearOperatorSessionCookie(response: NextResponse): void {
  response.cookies.set(OPERATOR_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}

export interface AuthenticatedOperator {
  id: string;
  username: string;
  name: string;
}

/**
 * Reads and verifies the current operator session cookie against the database.
 */
export async function getOperatorSession(): Promise<AuthenticatedOperator | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(OPERATOR_COOKIE_NAME)?.value;
  const payload: OperatorTokenPayload | null = await verifyOperatorToken(token);
  if (!payload) return null;

  const operator = await prisma.operator.findUnique({
    where: { id: payload.sub },
    select: { id: true, username: true, name: true },
  });

  return operator;
}

/**
 * Verifies operator session for Route Handlers. Returns null if unauthenticated.
 */
export async function requireOperator(): Promise<AuthenticatedOperator | null> {
  return getOperatorSession();
}

export function unauthorizedResponse(message = "Sesi operator tidak valid atau telah berakhir."): NextResponse {
  return NextResponse.json({ error: message }, { status: 401 });
}

/**
 * Verifies operator session for Server Components; redirects to /operator/login if unauthenticated.
 */
export async function requireOperatorOrRedirect(): Promise<AuthenticatedOperator> {
  const operator = await getOperatorSession();
  if (!operator) {
    redirect("/operator/login");
  }
  return operator;
}
