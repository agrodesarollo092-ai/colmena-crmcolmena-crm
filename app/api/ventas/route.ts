import { NextRequest, NextResponse } from "next/server";
import { db, newId } from "@/lib/db";
import { toISODate } from "@/lib/utils";

/**
 * Recibe ventas automáticamente.
 * URL: /api/ventas?key=CLAVE_DE_LA_MARCA
 * Formato simple: { "code": "maria", "orderRef": "#1045", "amount": 89900, "status": "PENDIENTE" }
 * También entiende el webhook de pedidos de Shopify (Order creation): usa el código de descuento o ?ref= del pedido.
 */
export async function POST(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key") || req.headers.get("x-colmena-key") || "";
  const sql = await db();
  const [brand] = await sql`select id from brands where webhook_key = ${key}`;
  if (!key || !brand) return NextResponse.json({ error: "clave inválida" }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  let code = "";
  let orderRef = "";
  let amount = 0;
  let status = "PENDIENTE";

  if (body.code) {
    code = String(body.code);
    orderRef = String(body.orderRef ?? body.order ?? "");
    amount = Math.round(Number(body.amount) || 0);
    if (["PENDIENTE", "CONFIRMADA", "CANCELADA"].includes(body.status)) status = body.status;
  } else {
    // Shopify order
    orderRef = String(body.name ?? body.order_number ?? body.id ?? "");
    amount = Math.round(Number(body.total_price ?? body.current_total_price ?? 0));
    const disc = (body.discount_codes ?? []).map((d: any) => String(d.code || ""));
    const attrs = (body.note_attributes ?? []).filter((n: any) => /ref|afiliado/i.test(n.name)).map((n: any) => String(n.value || ""));
    const fromUrl = String(body.landing_site ?? body.referring_site ?? "").match(/[?&]ref=([a-z0-9]+)/i)?.[1];
    const candidates = [...attrs, ...(fromUrl ? [fromUrl] : []), ...disc].map((c) => c.toLowerCase()).filter(Boolean);
    for (const c of candidates) {
      const [hit] = await sql`select code from affiliates where brand_id = ${brand.id} and code = ${c}`;
      if (hit) {
        code = hit.code;
        break;
      }
    }
    if (body.cancelled_at) status = "CANCELADA";
  }

  const [aff] = code ? await sql`select id, commission_pct from affiliates where brand_id = ${brand.id} and code = ${code.toLowerCase()}` : [];
  if (!aff) return NextResponse.json({ ok: true, attributed: false });

  const commission = status === "CONFIRMADA" ? Math.round((amount * aff.commissionPct) / 100) : 0;
  const [existing] = orderRef ? await sql`select id from sales where brand_id = ${brand.id} and order_ref = ${orderRef}` : [];
  if (existing) {
    await sql`update sales set status = ${status}, amount = ${amount}, commission = ${commission} where id = ${existing.id}`;
    return NextResponse.json({ ok: true, attributed: true, updated: true });
  }
  await sql`insert into sales ${sql({ id: newId(), brandId: brand.id, affiliateId: aff.id, orderRef, amount, status, commission, date: toISODate(new Date()), notes: "Automática" })}`;
  return NextResponse.json({ ok: true, attributed: true });
}
