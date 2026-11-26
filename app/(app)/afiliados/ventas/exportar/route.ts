import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { currentBrand } from "@/lib/brand";

export async function GET(req: NextRequest) {
  if (!(await getSession())) return new Response("No autorizado", { status: 401 });
  const month = req.nextUrl.searchParams.get("mes") || "";
  const brand = await currentBrand();
  const sql = await db();
  const rows = await sql`select s.*, a.name as affiliate_name, a.code, c.name as creator_name from sales s
    left join affiliates a on a.id = s.affiliate_id left join creators c on c.id = s.creator_id
    where s.brand_id = ${brand.id} ${/^\d{4}-\d{2}$/.test(month) ? sql`and to_char(s.date,'YYYY-MM') = ${month}` : sql``}
    order by s.date`;
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Fecha", "Pedido", "Afiliado", "Código", "Creadora", "Valor", "Estado", "Comisión", "Comisión pagada", "Notas"];
  const lines = rows.map((r) => [r.date, r.orderRef, r.affiliateName, r.code, r.creatorName, r.amount, r.status, r.commission, r.paid ? "Sí" : "No", r.notes].map(esc).join(";"));
  const csv = "﻿" + [head.map(esc).join(";"), ...lines].join("\r\n");
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="ventas-${brand.slug}-${month || "todas"}.csv"`,
    },
  });
}
