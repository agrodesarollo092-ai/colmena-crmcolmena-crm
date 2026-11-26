"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db, newId } from "@/lib/db";
import { endSession, requireUser, startSession } from "@/lib/auth";
import { BRAND_COOKIE } from "@/lib/brand";
import { slugify, str } from "@/lib/utils";

export type FormState = { error?: string; ok?: string } | undefined;

export async function setupAction(_: FormState, fd: FormData): Promise<FormState> {
  const sql = await db();
  const [{ count }] = await sql`select count(*)::int as count from users`;
  if (count > 0) return { error: "La cuenta principal ya fue creada. Inicia sesión." };
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const pass = str(fd, "password");
  if (!name || !email.includes("@")) return { error: "Escribe tu nombre y un correo válido." };
  if (pass.length < 6) return { error: "La contraseña debe tener mínimo 6 caracteres." };
  const brandsRaw = str(fd, "brands") || "RAYZEN, Justo y Bueno";
  const id = newId();
  await sql`insert into users ${sql({ id, name, email, passwordHash: await bcrypt.hash(pass, 10), role: "ADMIN" })}`;
  const [{ bc }] = await sql`select count(*)::int as bc from brands`;
  if (bc === 0) {
    const colors = ["#16a34a", "#f5a524", "#2563eb", "#db2777"];
    const names = brandsRaw.split(",").map((s) => s.trim()).filter(Boolean);
    for (let i = 0; i < names.length; i++) {
      await sql`insert into brands ${sql({
        id: newId(),
        name: names[i],
        slug: slugify(names[i]) || newId(),
        color: colors[i % colors.length],
        webhookKey: newId() + newId(),
      })}`;
    }
  }
  await startSession({ uid: id, name, role: "ADMIN" });
  redirect("/panel");
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const sql = await db();
  const email = str(fd, "email").toLowerCase();
  const pass = str(fd, "password");
  const [u] = await sql`select * from users where email = ${email}`;
  if (!u || !(await bcrypt.compare(pass, u.passwordHash))) return { error: "Correo o contraseña incorrectos." };
  await startSession({ uid: u.id, name: u.name, role: u.role });
  redirect("/panel");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

export async function switchBrand(fd: FormData) {
  await requireUser();
  const id = str(fd, "brandId");
  const back = str(fd, "back") || "/panel";
  const c = await cookies();
  c.set(BRAND_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  redirect(back.startsWith("/") ? back : "/panel");
}
