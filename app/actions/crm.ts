"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, newId } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { currentBrand } from "@/lib/brand";
import { STAGES, dateOrNull, int, stageLabel, str, todayISO } from "@/lib/utils";

async function log(creatorId: string, text: string, author: string) {
  const sql = await db();
  await sql`insert into activities ${sql({ id: newId(), creatorId, text, author })}`;
}

function creatorFields(fd: FormData) {
  return {
    name: str(fd, "name"),
    whatsapp: str(fd, "whatsapp"),
    city: str(fd, "city"),
    instagram: str(fd, "instagram"),
    tiktok: str(fd, "tiktok"),
    rate: int(fd, "rate"),
    videosPerMonth: int(fd, "videosPerMonth") || 4,
    contractSigned: fd.get("contractSigned") === "on",
    contractUrl: str(fd, "contractUrl"),
    productId: str(fd, "productId") || null,
    productSentAt: dateOrNull(fd, "productSentAt"),
    trackingNumber: str(fd, "trackingNumber"),
    dueDate: dateOrNull(fd, "dueDate"),
    deliveredAt: dateOrNull(fd, "deliveredAt"),
    videoUrl: str(fd, "videoUrl"),
    notes: str(fd, "notes"),
  };
}

export async function createCreator(fd: FormData) {
  const me = await requireUser();
  const brand = await currentBrand();
  const sql = await db();
  const f = creatorFields(fd);
  if (!f.name) redirect("/crm/nueva?error=nombre");
  const stage = STAGES.some((s) => s.key === str(fd, "stage")) ? str(fd, "stage") : "PROSPECTO";
  const id = newId();
  await sql`insert into creators ${sql({ id, brandId: brand.id, stage, ...f })}`;
  await log(id, `Creadora agregada en “${stageLabel(stage)}”.`, me.name);
  revalidatePath("/crm");
  redirect(`/crm/${id}`);
}

export async function updateCreator(fd: FormData) {
  const me = await requireUser();
  const sql = await db();
  const id = str(fd, "id");
  const [before] = await sql`select * from creators where id = ${id}`;
  if (!before) redirect("/crm");
  const f = creatorFields(fd);
  const stage = str(fd, "stage") || before.stage;
  await sql`update creators set ${sql({ ...f, stage })}, updated_at = now() where id = ${id}`;
  const changes: string[] = [];
  if (stage !== before.stage) changes.push(`etapa → ${stageLabel(stage)}`);
  if (f.contractSigned && !before.contractSigned) changes.push("contrato firmado");
  if (f.productSentAt && f.productSentAt !== before.productSentAt) changes.push(`producto enviado ${f.productSentAt}${f.trackingNumber ? " (guía " + f.trackingNumber + ")" : ""}`);
  if (f.dueDate && f.dueDate !== before.dueDate) changes.push(`entrega para ${f.dueDate}`);
  if (f.deliveredAt && f.deliveredAt !== before.deliveredAt) changes.push(`video entregado ${f.deliveredAt}`);
  await log(id, changes.length ? `Actualizó: ${changes.join(", ")}.` : "Actualizó la ficha.", me.name);
  revalidatePath("/crm");
  revalidatePath(`/crm/${id}`);
  redirect(`/crm/${id}?ok=1`);
}

export async function moveCreator(id: string, stage: string) {
  const me = await requireUser();
  if (!STAGES.some((s) => s.key === stage)) return;
  const sql = await db();
  const [c] = await sql`select stage, delivered_at from creators where id = ${id}`;
  if (!c || c.stage === stage) return;
  const extra: Record<string, unknown> = {};
  if (stage === "ENTREGADO" && !c.deliveredAt) extra.deliveredAt = todayISO();
  if (stage === "CONTRATO") extra.contractSigned = true;
  await sql`update creators set ${sql({ stage, ...extra })}, updated_at = now() where id = ${id}`;
  await log(id, `Movida a “${stageLabel(stage)}”.`, me.name);
  revalidatePath("/crm");
  revalidatePath("/panel");
}

export async function moveCreatorForm(fd: FormData) {
  await moveCreator(str(fd, "id"), str(fd, "stage"));
  const back = str(fd, "back");
  if (back) redirect(back);
}

export async function addActivity(fd: FormData) {
  const me = await requireUser();
  const id = str(fd, "id");
  const text = str(fd, "text");
  if (text) await log(id, text, me.name);
  revalidatePath(`/crm/${id}`);
}

export async function logWhatsapp(id: string, what: string) {
  const me = await requireUser();
  await log(id, `WhatsApp: ${what}`, me.name);
  revalidatePath(`/crm/${id}`);
}

export async function deleteCreator(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`delete from creators where id = ${str(fd, "id")}`;
  revalidatePath("/crm");
  redirect("/crm");
}
