import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "session";
export type UserRole = "ADMIN" | "USER";

export interface SessionPayload {
  userId: string;
  role: UserRole;
}

function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET environment variable is not set.");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Create a signed HS256 JWT for the user session.
 */
export async function createSessionToken(
  userId: string,
  role: UserRole
): Promise<string> {
  return new SignJWT({ userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecret());
}

/**
 * Verify a session JWT and return its payload, or null if invalid/expired.
 */
export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.userId === "string" &&
      (payload.role === "ADMIN" || payload.role === "USER")
    ) {
      return { userId: payload.userId, role: payload.role };
    }
    return null;
  } catch {
    return null;
  }
}
