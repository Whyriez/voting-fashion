import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";

export const OPERATOR_COOKIE_NAME = "operator_session";
export const OPERATOR_SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

export const VOTER_COOKIE_NAME = "voter_session";
export const VOTER_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export interface OperatorTokenPayload {
  sub: string;
  username: string;
  name: string;
}

export interface VoterTokenPayload {
  sub: string;
  username: string;
  name: string;
  satkerId: string;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET tidak valid atau belum diatur (minimal 16 karakter).");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Signs an operator session JWT (Edge-compatible).
 */
export async function signOperatorToken(payload: OperatorTokenPayload): Promise<string> {
  return new SignJWT({
    role: "operator",
    username: payload.username,
    name: payload.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${OPERATOR_SESSION_MAX_AGE}s`)
    .sign(getSecretKey());
}

/**
 * Verifies an operator JWT token (Edge-compatible). Rejects voter tokens.
 */
export async function verifyOperatorToken(
  token: string | undefined | null
): Promise<OperatorTokenPayload | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });

    if (
      payload.role !== "operator" ||
      typeof payload.sub !== "string" ||
      typeof payload.username !== "string" ||
      typeof payload.name !== "string"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      username: payload.username,
      name: payload.name,
    };
  } catch {
    return null;
  }
}

/**
 * Signs a voter session JWT (Edge-compatible).
 */
export async function signVoterToken(payload: VoterTokenPayload): Promise<string> {
  return new SignJWT({
    role: "voter",
    username: payload.username,
    name: payload.name,
    satkerId: payload.satkerId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${VOTER_SESSION_MAX_AGE}s`)
    .sign(getSecretKey());
}

/**
 * Verifies a voter JWT token (Edge-compatible). Rejects operator tokens.
 */
export async function verifyVoterToken(
  token: string | undefined | null
): Promise<VoterTokenPayload | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });

    if (
      payload.role !== "voter" ||
      typeof payload.sub !== "string" ||
      typeof payload.username !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.satkerId !== "string"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      username: payload.username,
      name: payload.name,
      satkerId: payload.satkerId,
    };
  } catch {
    return null;
  }
}
