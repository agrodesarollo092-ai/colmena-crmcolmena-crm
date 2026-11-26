import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "colmena_session";

function secretKey() {
  const base =
    process.env.AUTH_SECRET ||
    "colmena::" + (process.env.DATABASE_URL || process.env.POSTGRES_URL || "local-dev");
  return new TextEncoder().encode(base);
}

export type SessionData = { uid: string; name: string; role: string };

export async function signSession(data: SessionData) {
  return new SignJWT(data)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secretKey());
}

export async function readSession(token?: string | null): Promise<SessionData | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return { uid: String(payload.uid), name: String(payload.name), role: String(payload.role) };
  } catch {
    return null;
  }
}
