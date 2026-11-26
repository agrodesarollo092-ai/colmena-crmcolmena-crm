import Link from "next/link";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { baseUrl } from "@/lib/url";
import { createAffiliate } from "@/app/actions/affiliates";
import { CopyButton, Submit } from "@/components/Client";
import { cop, currentMonth, monthLabel } from "@/lib/utils";

export default async function AffiliatesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const brand = await currentBrand();
  const sql = await db();
  const month = currentMonth();
  const base = await baseUrl();
  const rows = await sql`
    select a.*,
      (select count(*)::int from clicks k where k.affiliate_id = a.id and to_char(k.created_at at time zone 'America/Bogota','YYYY-MM') = ${month}) as clicks,
      (select count(*)::int from sales s where s.affiliate_id = a.id and s.status = 'CONFIRMADA' and to_char(s.date,'YYYY-MM') = ${month}) as sales_month,
      (select coalesce(sum(commission),0)::int from sales s where s.affiliate_id = a.id and s.status = 'CONFIRMADA' and to_char(s.date,'YYYY-MM') = ${month}) as com_month,
      (select count(*)::int from sales s where s.affiliate_id = a.id and s.status = 'PENDIENTE') as pending,
      (select coalesce(sum(commission),0)::int from sales s where s.affiliate_id = a.id and s.status = 'CONFIRMADA' and not s.paid)
        + (select coalesce(sum(amount),0)::int from bonuses b where b.affiliate_id = a.id and not b.paid) as owed
    from affiliates a where a.brand_id = ${brand.id}
    order by sales_month desc, com_month desc, a.created_at desc`;
  const totals = rows.reduce((t, r) => ({ s: t.s + r.salesMonth, c: t.c + r.comMonth, k: t.k + r.clicks, o: t.o + r.owed }), { s: 0, c: 0, k: 0, o: 0 });
  const joinUrl = `${base}/unete/${brand.slug}`;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar">
        <div><h1>Afiliados</h1><p className="sub">{brand.name} · un link por persona, comisión solo sobre ventas confirmadas.</p></div>
        <div className="row"><Link className="btn ghost" href="/afiliados/ventas">Ventas</Link></div>
      </div>
      {sp.error && <div className="alert bad">Escribe el nombre del afiliado.</div>}

      <div className="grid g4">
        <div className="card stat"><div className="l">Afiliados</div><div className="v">{rows.length}</div><div className="d muted">{rows.filter((r) => r.status === "ACTIVO").length} activos</div></div>
        <div className="card stat"><div className="l">Clics en {monthLabel(month)}</div><div className="v">{totals.k}</div></div>
        <div className="card stat"><div className="l">Ventas confirmadas del mes</div><div className="v">{totals.s}</div><div className="d muted">{cop(totals.c)} en comisiones</div></div>
        <div className="card stat"><div className="l">Por pagar (comisiones + bonos)</div><div className="v">{cop(totals.o)}</div></div>
      </div>

      <div className="grid g2">
        <div className="card stack">
          <h2>Página de inscripción</h2>
          <p className="small muted">Comparte este link: la persona se inscribe sola con su WhatsApp y recibe su link y su panel de ganancias.</p>
          <div className="row" style={{ flexWrap: "nowrap" }}><input readOnly value={joinUrl} className="mono" /><CopyButton text={joinUrl} /></div>
          <a href={joinUrl} target="_blank" rel="noreferrer" className="small bold">Abrir página →</a>
        </div>
        <details className="card">
          <summary className="row between"><h2>+ Agregar afiliado a mano</h2></summary>
          <form action={createAffiliate} className="fgrid" style={{ marginTop: 12 }}>
            <label className="f">Nombre *<input name="name" required /></label>
            <label className="f">WhatsApp<input name="whatsapp" inputMode="tel" /></label>
            <label className="f">Código del link (opcional)<input name="code" placeholder="se crea con el nombre" /></label>
            <label className="f">% comisión<input name="commissionPct" defaultValue={brand.defaultCommission} inputMode="decimal" /></label>
            <div className="full"><Submit className="btn honey">Crear afiliado</Submit></div>
          </form>
        </details>
      </div>

      <div className="card">
        <div className="card-h"><h2>Ranking de {monthLabel(month)}</h2></div>
        {rows.length === 0 ? <div className="empty">Aún no hay afiliados. Comparte la página de inscripción o agrega uno.</div> : (
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>Afiliado</th><th>Link</th><th>Clics</th><th>Ventas</th><th>Comisión mes</th><th>Pendientes</th><th>Por pagar</th></tr></thead>
            <tbody>{rows.map((a, i) => {
              const link = `${base}/r/${a.code}`;
              return (
                <tr key={a.id}>
                  <td className="bold">{a.salesMonth > 0 ? (["🥇", "🥈", "🥉"][i] ?? i + 1) : "—"}</td>
                  <td><Link href={`/afiliados/${a.id}`} className="bold">{a.name}</Link>{a.status === "PAUSADO" && <span className="badge" style={{ marginLeft: 6 }}>Pausado</span>}<div className="tiny muted">{a.commissionPct}% · {a.whatsapp}</div></td>
                  <td><div className="row" style={{ flexWrap: "nowrap" }}><span className="mono">/r/{a.code}</span><CopyButton text={link} /></div></td>
                  <td>{a.clicks}</td>
                  <td>{a.salesMonth}</td>
                  <td>{cop(a.comMonth)}</td>
                  <td>{a.pending ? <span className="badge amber">{a.pending}</span> : 0}</td>
                  <td className="bold">{cop(a.owed)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}
