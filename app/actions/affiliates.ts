"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, newId } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { currentBrand } from "@/lib/brand";
import { dateOrNull, int, num, slugify, str, todayISO } from "@/lib/utils";
import type { FormState } from "./auth";

async function uniqueCode(base: string) {
  const sql = await db();
  let code = (slugify(base).replace(/-/g, "").slice(0, 12) || "afiliado").toLowerCase();
  const [hit] = await sql`select 1 from affiliates where code = ${code}`;
  if (hit) code = code + Math.floor(100 + Math.random() * 900);
  return code;
}

export async function createAffiliate(fd: FormData) {
  await requireUser();
  const brand = await currentBrand();
  const sql = await db();
  const name = str(fd, "name");
  if (!name) redirect("/afiliados?error=nombre");
  const wanted = str(fd, "code");
  const code = await uniqueCode(wanted || name);
  const id = newId();
  await sql`insert into affiliates ${sql({
    id,
    brandId: brand.id,
    name,
    whatsapp: str(fd, "whatsapp"),
    email: str(fd, "email"),
    code,
    portalToken: newId() + newId(),
    commissionPct: num(fd, "commissionPct") || brand.defaultCommission,
  })}`;
  revalidatePath("/afiliados");
  redirect(`/afiliados/${id}`);
}

export async function updateAffiliate(fd: FormData) {
  await requireUser();
  const sql = await db();
  const id = str(fd, "id");
  await sql`update affiliates set ${sql({
    name: str(fd, "name"),
    whatsapp: str(fd, "whatsapp"),
    email: str(fd, "email"),
    commissionPct: num(fd, "commissionPct"),
    status: str(fd, "status") === "PAUSADO" ? "PAUSADO" : "ACTIVO",
  })} where id = ${id}`;
  revalidatePath(`/afiliados/${id}`);
  redirect(`/afiliados/${id}?ok=1`);
}

export async function deleteAffiliate(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`delete from affiliates where id = ${str(fd, "id")}`;
  revalidatePath("/afiliados");
  redirect("/afiliados");
}

function commissionFor(amount: number, pct: number, status: string) {
  return status === "CONFIRMADA" ? Math.round((amount * pct) / 100) : 0;
}

export async function registerSale(fd: FormData) {
  await requireUser();
  const brand = await currentBrand();
  const sql = await db();
  const affiliateId = str(fd, "affiliateId") || null;
  const creatorId = str(fd, "creatorId") || null;
  const amount = int(fd, "amount");
  const status = ["PENDIENTE", "CONFIRMADA", "CANCELADA"].includes(str(fd, "status")) ? str(fd, "status") : "PENDIENTE";
  let pct = 0;
  if (affiliateId) {
    const [a] = await sql`select commission_pct from affiliates where id = ${affiliateId}`;
    pct = a?.commissionPct ?? 0;
  }
  await sql`insert into sales ${sql({
    id: newId(),
    brandId: brand.id,
    affiliateId,
    creatorId,
    orderRef: str(fd, "orderRef"),
    amount,
    status,
    commission: commissionFor(amount, pct, status),
    date: dateOrNull(fd, "date") || todayISO(),
    notes: str(fd, "notes"),
  })}`;
  revalidatePath("/afiliados");
  const back = str(fd, "back");
  redirect(back || "/afiliados/ventas?ok=1");
}

export async function setSaleStatus(fd: FormData) {
  await requireUser();
  const sql = await db();
  const id = str(fd, "id");
  const status = str(fd, "status");
  const [s] = await sql`select s.amount, a.commission_pct from sales s left join affiliates a on a.id = s.affiliate_id where s.id = ${id}`;
  if (!s) return;
  await sql`update sales set status = ${status}, commission = ${commissionFor(s.amount, s.commissionPct ?? 0, status)} where id = ${id}`;
  revalidatePath("/afiliados", "layout");
  const back = str(fd, "back");
  if (back) redirect(back);
}

export async function toggleSalePaid(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`update sales set paid = not paid where id = ${str(fd, "id")}`;
  revalidatePath("/afiliados", "layout");
  const back = str(fd, "back");
  if (back) redirect(back);
}

export async function deleteSale(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`delete from sales where id = ${str(fd, "id")}`;
  revalidatePath("/afiliados", "layout");
  const back = str(fd, "back");
  if (back) redirect(back);
}

export async function addBonus(fd: FormData) {
  await requireUser();
  const sql = await db();
  const affiliateId = str(fd, "affiliateId");
  const amount = int(fd, "amount");
  if (amount > 0) {
    await sql`insert into bonuses ${sql({ id: newId(), affiliateId, amount, reason: str(fd, "reason"), date: dateOrNull(fd, "date") || todayISO() })}`;
  }
  revalidatePath(`/afiliados/${affiliateId}`);
  redirect(`/afiliados/${affiliateId}?ok=bono`);
}

export async function toggleBonusPaid(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`update bonuses set paid = not paid where id = ${str(fd, "id")}`;
  revalidatePath(`/afiliados/${str(fd, "affiliateId")}`);
}

export async function deleteBonus(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`delete from bonuses where id = ${str(fd, "id")}`;
  revalidatePath(`/afiliados/${str(fd, "affiliateId")}`);
}

/** Inscripción pública desde /unete/[marca] */
export async function joinAffiliate(_: FormState, fd: FormData): Promise<FormState> {
  const sql = await db();
  const slug = str(fd, "slug");
  const [brand] = await sql`select * from brands where slug = ${slug}`;
  if (!brand) return { error: "Marca no encontrada." };
  const name = str(fd, "name");
  const whatsapp = str(fd, "whatsapp");
  if (name.length < 3 || whatsapp.replace(/\D/g, "").length < 10) return { error: "Escribe tu nombre completo y un WhatsApp válido." };
  if (fd.get("terms") !== "on") return { error: "Debes aceptar las condiciones del programa." };
  const [dup] = await sql`select portal_token from affiliates where brand_id = ${brand.id} and regexp_replace(whatsapp, '\\D', '', 'g') = ${whatsapp.replace(/\D/g, "")}`;
  if (dup) redirect(`/mi-link/${dup.portalToken}?ya=1`);
  const token = newId() + newId();
  await sql`insert into affiliates ${sql({
    id: newId(),
    brandId: brand.id,
    name,
    whatsapp,
    email: str(fd, "email"),
    code: await uniqueCode(name),
    portalToken: token,
    commissionPct: brand.defaultCommission,
  })}`;
  redirect(`/mi-link/${token}?nuevo=1`);
}
