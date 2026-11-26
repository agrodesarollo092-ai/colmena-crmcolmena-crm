"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, newId } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { currentBrand } from "@/lib/brand";
import { int, num, str, weeksOfMonth, ANGLES } from "@/lib/utils";
import { aiScript, templateScript } from "@/lib/scripts";

export async function savePlan(fd: FormData) {
  await requireUser();
  const brand = await currentBrand();
  const sql = await db();
  const month = str(fd, "month");
  const salesGoal = int(fd, "salesGoal");
  const salesPerVideo = Math.max(0.1, num(fd, "salesPerVideo") || 5);
  const notes = str(fd, "notes");
  await sql`
    insert into monthly_plans ${sql({ id: newId(), brandId: brand.id, month, salesGoal, salesPerVideo, notes })}
    on conflict (brand_id, month) do update set sales_goal = excluded.sales_goal, sales_per_video = excluded.sales_per_video, notes = excluded.notes`;
  revalidatePath("/plan");
  redirect(`/plan?mes=${month}&ok=1`);
}

/** Crea los guiones que faltan del mes según el plan, repartidos por semana y creadora. */
export async function generateMonthScripts(fd: FormData) {
  await requireUser();
  const brand = await currentBrand();
  const sql = await db();
  const month = str(fd, "month");
  const useAi = fd.get("ai") === "on";
  const [plan] = await sql`select * from monthly_plans where brand_id = ${brand.id} and month = ${month}`;
  if (!plan) redirect(`/plan?mes=${month}&error=plan`);
  const needed = Math.ceil(plan.salesGoal / Math.max(0.1, plan.salesPerVideo));
  const [{ existing }] = await sql`select count(*)::int as existing from scripts where brand_id = ${brand.id} and month = ${month}`;
  const missing = Math.min(60, Math.max(0, needed - existing));
  if (!missing) redirect(`/plan?mes=${month}&ok=completo`);

  const creators = await sql`select id, name from creators where brand_id = ${brand.id} and stage not in ('PROSPECTO','CONTACTADA') order by name`;
  const products = await sql`select * from products where brand_id = ${brand.id} and active order by created_at`;
  const weeks = weeksOfMonth(month);

  for (let i = 0; i < missing; i++) {
    const idx = existing + i;
    const week = weeks[Math.min(weeks.length - 1, Math.floor((idx * weeks.length) / Math.max(needed, 1)))].n;
    const creator = creators.length ? creators[idx % creators.length] : null;
    const product = products.length ? products[idx % products.length] : null;
    const angle = ANGLES[idx % ANGLES.length];
    const ctx = {
      brandName: brand.name,
      voice: brand.voice,
      productName: product?.name || "nuestro producto",
      benefits: product?.benefits || "",
      angle,
      creatorName: creator?.name,
    };
    const content = (useAi && (await aiScript({ ...ctx, rules: brand.rules, bannedWords: brand.bannedWords }))) || templateScript(ctx, idx * 7 + 3);
    await sql`insert into scripts ${sql({
      id: newId(),
      brandId: brand.id,
      productId: product?.id ?? null,
      creatorId: creator?.id ?? null,
      title: `${product?.name || "Video"} · ${angle}`,
      angle,
      ...content,
      status: "BORRADOR",
      month,
      week,
    })}`;
  }
  revalidatePath("/plan");
  revalidatePath("/guiones");
  redirect(`/plan?mes=${month}&ok=generados&n=${missing}`);
}

function scriptFields(fd: FormData) {
  return {
    title: str(fd, "title") || "Guion sin título",
    angle: str(fd, "angle"),
    hook: str(fd, "hook"),
    body: str(fd, "body"),
    cta: str(fd, "cta"),
    productId: str(fd, "productId") || null,
    creatorId: str(fd, "creatorId") || null,
    month: str(fd, "month"),
    week: int(fd, "week"),
    videoUrl: str(fd, "videoUrl"),
  };
}

export async function createScript(fd: FormData) {
  await requireUser();
  const brand = await currentBrand();
  const sql = await db();
  const id = newId();
  const f = scriptFields(fd);
  if (!f.hook && !f.body) {
    const [product] = f.productId ? await sql`select * from products where id = ${f.productId}` : [];
    const [creator] = f.creatorId ? await sql`select name from creators where id = ${f.creatorId}` : [];
    const ctx = {
      brandName: brand.name,
      voice: brand.voice,
      productName: product?.name || "nuestro producto",
      benefits: product?.benefits || "",
      angle: f.angle || "Beneficio directo",
      creatorName: creator?.name,
    };
    const content = (fd.get("ai") === "on" && (await aiScript({ ...ctx, rules: brand.rules, bannedWords: brand.bannedWords }))) || templateScript(ctx);
    Object.assign(f, content);
  }
  await sql`insert into scripts ${sql({ id, brandId: brand.id, status: "BORRADOR", ...f })}`;
  revalidatePath("/guiones");
  redirect(`/guiones/${id}`);
}

export async function updateScript(fd: FormData) {
  await requireUser();
  const sql = await db();
  const id = str(fd, "id");
  await sql`update scripts set ${sql(scriptFields(fd))}, updated_at = now() where id = ${id}`;
  revalidatePath("/guiones");
  revalidatePath(`/guiones/${id}`);
  redirect(`/guiones/${id}?ok=1`);
}

export async function regenerateScript(fd: FormData) {
  await requireUser();
  const brand = await currentBrand();
  const sql = await db();
  const id = str(fd, "id");
  const [s] = await sql`select s.*, p.name as product_name, p.benefits, c.name as creator_name from scripts s
    left join products p on p.id = s.product_id left join creators c on c.id = s.creator_id where s.id = ${id}`;
  if (!s) redirect("/guiones");
  const ctx = {
    brandName: brand.name,
    voice: brand.voice,
    productName: s.productName || "nuestro producto",
    benefits: s.benefits || "",
    angle: s.angle || "Beneficio directo",
    creatorName: s.creatorName || undefined,
  };
  const content = (fd.get("ai") === "on" && (await aiScript({ ...ctx, rules: brand.rules, bannedWords: brand.bannedWords }))) || templateScript(ctx);
  await sql`update scripts set ${sql(content)}, status = 'BORRADOR', updated_at = now() where id = ${id}`;
  revalidatePath(`/guiones/${id}`);
  redirect(`/guiones/${id}?ok=nuevo`);
}

async function applyStatus(id: string, status: string, feedback: string, author: string) {
  const sql = await db();
  await sql`update scripts set status = ${status}, feedback = ${feedback || sql`feedback`}, updated_at = now() where id = ${id}`;
  if (status === "ENVIADO") {
    const [s] = await sql`select creator_id, title from scripts where id = ${id}`;
    if (s?.creatorId) {
      await sql`insert into activities ${sql({ id: newId(), creatorId: s.creatorId, text: `Guion enviado: “${s.title}”.`, author })}`;
      await sql`update creators set stage = 'GUION_ENVIADO', updated_at = now() where id = ${s.creatorId} and stage in ('CONTRATO','PRODUCTO_ENVIADO')`;
    }
  }
  if (status === "GRABADO") {
    const [s] = await sql`select creator_id from scripts where id = ${id}`;
    if (s?.creatorId) {
      await sql`update creators set stage = 'ENTREGADO', delivered_at = coalesce(delivered_at, current_date), updated_at = now() where id = ${s.creatorId} and stage in ('GUION_ENVIADO','GRABANDO','PRODUCTO_ENVIADO','CONTRATO')`;
    }
  }
  revalidatePath("/guiones");
  revalidatePath(`/guiones/${id}`);
}

export async function setScriptStatus(fd: FormData) {
  const me = await requireUser();
  const id = str(fd, "id");
  await applyStatus(id, str(fd, "status"), str(fd, "feedback"), me.name);
  const back = str(fd, "back");
  redirect(back || `/guiones/${id}`);
}

export async function markScriptSent(id: string) {
  const me = await requireUser();
  await applyStatus(id, "ENVIADO", "", me.name);
}

export async function deleteScript(fd: FormData) {
  await requireUser();
  const sql = await db();
  await sql`delete from scripts where id = ${str(fd, "id")}`;
  revalidatePath("/guiones");
  redirect("/guiones");
}

