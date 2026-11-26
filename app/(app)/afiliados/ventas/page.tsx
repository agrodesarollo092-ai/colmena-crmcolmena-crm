import Link from "next/link";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { registerSale } from "@/app/actions/affiliates";
import { Submit } from "@/components/Client";
import SalesTable from "@/components/SalesTable";
import { cop, currentMonth, monthLabel, shiftMonth, todayISO } from "@/lib/utils";

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ mes?: string; estado?: string; ok?: string }> }) {
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : currentMonth();
  const estado = sp.estado ?? "";
  const brand = await currentBrand();
  const sql = await db();
  const [sales, affiliates, creators] = await Promise.all([
    sql`select s.*, a.name as affiliate_name, c.name as creator_name from sales s
        left join affiliates a on a.id = s.affiliate_id left join creators c on c.id = s.creator_id
        where s.brand_id = ${brand.id} and to_char(s.date,'YYYY-MM') = ${month} ${estado ? sql`and s.status = ${estado}` : sql``}
        order by s.date desc, s.created_at desc`,
    sql`select id, name from affiliates where brand_id = ${brand.id} order by name`,
    sql`select id, name from creators where brand_id = ${brand.id} order by name`,
  ]);
  const conf = sales.filter((s) => s.status === "CONFIRMADA");
  const back = `/afiliados/ventas?mes=${month}&estado=${estado}`;
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ mes: month, estado, ...o }).toString();

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar">
        <div><Link href="/afiliados" className="small muted">← Afiliados</Link><h1 style={{ marginTop: 6 }}>Ventas · {monthLabel(month)}</h1><p className="sub">Con contraentrega, confirma la venta cuando el pedido se entregue. Las canceladas no pagan comisión.</p></div>
        <div className="row">
          <Link className="btn ghost sm" href={qs({ mes: shiftMonth(month, -1) })}>←</Link>
          <Link className="btn ghost sm" href={qs({ mes: shiftMonth(month, 1) })}>→</Link>
          <a className="btn ghost" href={`/afiliados/ventas/exportar?mes=${month}`}>Exportar a Excel (CSV)</a>
        </div>
      </div>
      {sp.ok && <div className="alert ok">Venta registrada.</div>}

      <div className="grid g4">
        <div className="card stat"><div className="l">Registradas</div><div className="v">{sales.length}</div></div>
        <div className="card stat"><div className="l">Confirmadas</div><div className="v">{conf.length}</div><div className="d muted">{cop(conf.reduce((t, s) => t + s.amount, 0))}</div></div>
        <div className="card stat"><div className="l">Pendientes</div><div className="v">{sales.filter((s) => s.status === "PENDIENTE").length}</div></div>
        <div className="card stat"><div className="l">Comisiones</div><div className="v">{cop(conf.reduce((t, s) => t + s.commission, 0))}</div></div>
      </div>

      <details className="card" open={sales.length === 0}>
        <summary><h2>+ Registrar venta</h2></summary>
        <form action={registerSale} className="fgrid" style={{ marginTop: 12, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <input type="hidden" name="back" value={back} />
          <label className="f">Afiliado<select name="affiliateId"><option value="">— Ninguno —</option>{affiliates.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label className="f">Video de la creadora<select name="creatorId"><option value="">— Ninguna —</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="f">N.º pedido<input name="orderRef" placeholder="#1045" /></label>
          <label className="f">Valor (COP)<input name="amount" inputMode="numeric" required /></label>
          <label className="f">Fecha<input type="date" name="date" defaultValue={todayISO()} /></label>
          <label className="f">Estado<select name="status"><option value="PENDIENTE">Pendiente</option><option value="CONFIRMADA">Confirmada</option></select></label>
          <div className="full"><Submit className="btn honey">Registrar</Submit></div>
        </form>
      </details>

      <div className="tabs">
        {[["", "Todas"], ["PENDIENTE", "Pendientes"], ["CONFIRMADA", "Confirmadas"], ["CANCELADA", "Canceladas"]].map(([k, l]) => <Link key={k} href={qs({ estado: k })} className={estado === k ? "on" : ""}>{l}</Link>)}
      </div>
      <div className="card"><SalesTable sales={sales as any} back={back} /></div>
    </div>
  );
}
