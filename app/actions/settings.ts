"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, newId } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { currentBrand } from "@/lib/brand";
import { int, num, slugify, str } from "@/lib/utils";
import type { FormState } from "./auth";

export async function saveBrand(fd: FormData) {
  await requireAdmin();
  const sql = await db();
  const id = str(fd, "id");
  await sql`update brands set ${sql({
    name: str(fd, "name"),
    color: str(fd, "color") || "#f5a524",
    website: str(fd, "website"),
    voice: str(fd, "voice"),
    rules: str(fd, "rules"),
    bannedWords: str(fd, "bannedWords"),
    defaultCommission: num(fd, "defaultCommission") || 10,
  })} where id = ${id}`;
  revalidatePath("/", "layout");
  redirect("/ajustes?ok=marca");
}

export async function createBrand(fd: FormData) {
  await requireAdmin();
  const sql = await db();
  const name = str(fd, "name");
  if (!name) return;
  let slug = slugify(name) || newId();
  const [exists] = await sql`select 1 from brands where slug = ${slug}`;
  if (exists) slug = slug + "-" + newId().slice(0, 4);
  await sql`insert into brands ${sql({ id: newId(), name, slug, color: str(fd, "color") || "#2563eb", webhookKey: newId() + newId() })}`;
  revalidatePath("/", "layout");
  redirect("/ajustes?ok=marca");
}

export async function deleteBrand(fd: FormData) {
  await requireAdmin();
  const sql = await db();
  const [{ count }] = await sql`select count(*)::int as count from brands`;
  if (count <= 1) redirect("/ajustes?error=ultima");
  await sql`delete from brands where id = ${str(fd, "id")}`;
  revalidatePath("/", "layout");
  redirect("/ajustes");
}

export async function addProduct(fd: FormData) {
  await requireUser();
  const sql = await db();
  const brand = await currentBrand();
  const name = str(fd, "name");
  if (!name) return;
  await sql`insert into products ${sql({
    id: newId(),
    brandId: brand.id,
    name,
    price: int(fd, "price"),
    url: str(fd, "url"),
    benefits: str(fd, "benefits"),
  })}`;
  revalidatePath("/ajustes");
}

export async function updateProduct(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`update products set ${sql({
    name: str(fd, "name"),
    price: int(fd, "price"),
    url: str(fd, "url"),
    benefits: str(fd, "benefits"),
    active: fd.get("active") === "on",
  })} where id = ${str(fd, "id")}`;
  revalidatePath("/ajustes");
}

export async function deleteProduct(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`delete from products where id = ${str(fd, "id")}`;
  revalidatePath("/ajustes");
}

export async function addUser(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const sql = await db();
  const email = str(fd, "email").toLowerCase();
  const pass = str(fd, "password");
  const name = str(fd, "name");
  if (!name || !email.includes("@")) return { error: "Nombre y correo válidos." };
  if (pass.length < 6) return { error: "Contraseña de mínimo 6 caracteres." };
  const [exists] = await sql`select 1 from users where email = ${email}`;
  if (exists) return { error: "Ese correo ya tiene cuenta." };
  await sql`insert into users ${sql({ id: newId(), name, email, passwordHash: await bcrypt.hash(pass, 10), role: str(fd, "role") === "ADMIN" ? "ADMIN" : "EQUIPO" })}`;
  revalidatePath("/ajustes");
  return { ok: `Listo: ${name} ya puede entrar con ${email}.` };
}

export async function deleteUser(fd: FormData) {
  const me = await requireAdmin();
  const id = str(fd, "id");
  if (id === me.uid) return;
  const sql = await db();
  await sql`delete from users where id = ${id}`;
  revalidatePath("/ajustes");
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const sql = await db();
  const [u] = await sql`select * from users where id = ${me.uid}`;
  if (!(await bcrypt.compare(str(fd, "current"), u.passwordHash))) return { error: "La contraseña actual no coincide." };
  const pass = str(fd, "password");
  if (pass.length < 6) return { error: "La nueva contraseña debe tener mínimo 6 caracteres." };
  await sql`update users set password_hash = ${await bcrypt.hash(pass, 10)} where id = ${me.uid}`;
  return { ok: "Contraseña actualizada." };
}
