import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { readSession, SESSION_COOKIE, signSession, SessionData } from "./session";

export async function getSession() {
  const c = await cookies();
  return readSession(c.get(SESSION_COOKIE)?.value);
}

export async function requireUser(): Promise<SessionData> {
  const s = await getSession();
  if (!s) redirect("/login");
  const sql = await db();
  const [u] = await sql`select id, name, role from users where id = ${s.uid}`;
  if (!u) redirect("/login");
  return { uid: u.id, name: u.name, role: u.role };
}

export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "ADMIN") redirect("/panel");
  return u;
}

export async function startSession(data: SessionData) {
  const token = await signSession(data);
  const c = await cookies();
  c.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endSession() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
}
