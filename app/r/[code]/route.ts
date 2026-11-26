import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const sql = await db();
  const [a] = await sql`select a.id, a.code, a.status, b.website from affiliates a join brands b on b.id = a.brand_id where a.code = ${code.toLowerCase()}`;
  if (!a) return NextResponse.redirect(new URL("/", req.url));

  let target = a.website || "";
  const p = req.nextUrl.searchParams.get("p");
  if (p) {
    const [prod] = await sql`select url from products p join affiliates a on a.brand_id = p.brand_id where p.id = ${p} and a.id = ${a.id}`;
    if (prod?.url) target = prod.url;
  }
  if (a.status === "ACTIVO") {
    const ua = req.headers.get("user-agent") || "";
    if (!/bot|crawl|spider|facebookexternalhit|whatsapp|preview/i.test(ua)) {
      await sql`insert into clicks (affiliate_id) values (${a.id})`;
    }
  }
  if (!/^https?:\/\//i.test(target)) {
    return new NextResponse("Esta marca todavía no tiene su tienda configurada.", { status: 200, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const url = new URL(target);
  url.searchParams.set("ref", a.code);
  url.searchParams.set("utm_source", "afiliado");
  url.searchParams.set("utm_medium", "link");
  url.searchParams.set("utm_campaign", a.code);
  const res = NextResponse.redirect(url.toString(), 302);
  res.cookies.set("colmena_ref", a.code, { maxAge: 60 * 60 * 24 * 30, path: "/" });
  return res;
}
