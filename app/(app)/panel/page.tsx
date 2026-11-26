import Link from "next/link";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { requireUser } from "@/lib/auth";
import { ACTIVE_STAGES, STAGES, cop, currentMonth, fmtDate, monthLabel, todayISO, waLink } from "@/lib/utils";
import { msgLate, msgReminder } from "@/lib/messages";
import { IAlert } from "@/components/Icons";

export default async function Panel() {
  const user = await requireUser();
  const brand = await currentBrand();
  const sql = await db();
  const today = todayISO();
  const month = currentMonth();
  const in2 = new Date(Date.parse(today) + 2 * 86400000).toISOString().slice(0, 10);
  const d14 = new Date(Date.parse(today) - 13 * 86400000).toISOString().slice(0, 10);
  const d28 = new Date(Date.parse(today) - 27 * 86400000).toISOString().slice(0, 10);

  const [byStage, late, soon, [plan], [scr], [sales], [prev], top] = await Promise.all([
    sql`select stage, count(*)::int as n from creators where brand_id = ${brand.id} group by stage`,
    sql`select c.*, p.name as product_name from creators c left join products p on p.id = c.product_id
        where c.brand_id = ${brand.id} and c.due_date < ${today} and c.stage in ${sql(ACTIVE_STAGES)} order by c.due_date`,
    sql`select c.*, p.name as product_name from creators c left join products p on p.id = c.product_id
        where c.brand_id = ${brand.id} and c.due_date between ${today} and ${in2} and c.stage in ${sql(ACTIVE_STAGES)} order by c.due_date`,
    sql`select * from monthly_plans where brand_id = ${brand.id} and month = ${month}`,
    sql`select count(*)::int as total,
          count(*) filter (where status in ('APROBADO','ENVIADO','GRABADO','PUBLICADO'))::int as aprobados,
          count(*) filter (where status in ('GRABADO','PUBLICADO'))::int as grabados,
          count(*) filter (where status = 'EN_REVISION')::int as revision
        from scripts where brand_id = ${brand.id} and month = ${month}`,
    sql`select count(*)::int as n, coalesce(sum(amount),0)::int as total, coalesce(sum(commission),0)::int as com
        from sales where brand_id = ${brand.id} and status = 'CONFIRMADA' and date >= ${d14}`,
    sql`select count(*)::int as n, coalesce(sum(amount),0)::int as total
        from sales where brand_id = ${brand.id} and status = 'CONFIRMADA' and date >= ${d28} and date < ${d14}`,
    sql`select a.id, a.name, count(s.id)::int as n, coalesce(sum(s.commission),0)::int as com from affiliates a
        join sales s on s.affiliate_id = a.id and s.status = 'CONFIRMADA' and to_char(s.date,'YYYY-MM') = ${month}
        where a.brand_id = ${brand.id} group by a.id order by n desc, com desc limit 5`,
  ]);

  const count = (k: string) => byStage.find((r) => r.stage === k)?.n ?? 0;
  const totalCreators = byStage.reduce((a, r) => a + r.n, 0);
  const activeCreators = ACTIVE_STAGES.reduce((a, k) => a + count(k), 0);
  const needed = plan ? Math.ceil(plan.salesGoal / Math.max(0.1, plan.salesPerVideo)) : 0;
  const trend = prev.n === 0 ? null : Math.round(((sales.n - prev.n) / prev.n) * 100);

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="topbar">
        <div>
          <h1>Hola, {user.name.split(" ")[0]}</h1>
          <p className="sub"><span className="brand-dot" />{brand.name} · {fmtDate(today)}</p>
        </div>
        <div className="row">
          <Link className="btn ghost" href="/crm/nueva">+ Creadora</Link>
          <Link className="btn honey" href="/guiones?nuevo=1">+ Guion</Link>
        </div>
      </div>

      {late.length > 0 && (
        <div className="alert bad"><IAlert /> <span>{late.length} creadora{late.length > 1 ? "s" : ""} con entrega atrasada. Escríbeles desde la lista de abajo.</span></div>
      )}

      <div className="grid g4">
        <div className="card stat"><div className="l">Creadoras</div><div className="v">{totalCreators}</div><div className="d muted">{activeCreators} trabajando ahora</div></div>
        <div className="card stat"><div className="l">Videos del mes</div><div className="v">{scr.grabados}<span className="muted" style={{ fontSize: 16 }}> / {needed || "—"}</span></div><div className="d muted">{scr.aprobados} guiones aprobados · {scr.revision} en revisión</div></div>
        <div className="card stat"><div className="l">Ventas afiliados (14 días)</div><div className="v">{sales.n}</div>
          <div className="d">{trend === null ? <span className="muted">Sin datos de las 2 semanas anteriores</span> : <span className={trend >= 0 ? "up" : "down"}>{trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}% vs. 2 semanas anteriores</span>}</div></div>
        <div className="card stat"><div className="l">Comisiones (14 días)</div><div className="v">{cop(sales.com)}</div><div className="d muted">sobre {cop(sales.total)} vendidos</div></div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h"><h2>Entregas para revisar</h2><Link href="/crm" className="small muted">Ver tablero →</Link></div>
          {late.length + soon.length === 0 ? (
            <div className="empty">Nada atrasado ni por vencer en los próximos 2 días. 🎉</div>
          ) : (
            <div className="table-wrap"><table><tbody>
              {[...late.map((c) => ({ ...(c as any), kind: "late" })), ...soon.map((c) => ({ ...(c as any), kind: "soon" }))].map((c: any) => (
                <tr key={c.id}>
                  <td><Link href={`/crm/${c.id}`} className="bold">{c.name}</Link><div className="tiny muted">{c.productName || "Sin producto"}</div></td>
                  <td>{c.kind === "late" ? <span className="badge red">Atrasada · {fmtDate(c.dueDate)}</span> : <span className="badge amber">{c.dueDate === today ? "Hoy" : fmtDate(c.dueDate)}</span>}</td>
                  <td style={{ textAlign: "right" }}>
                    {c.whatsapp ? (
                      <a className="btn wa sm" target="_blank" rel="noreferrer" href={waLink(c.whatsapp, c.kind === "late" ? msgLate(c.name, c.dueDate, brand.name) : msgReminder(c.name, c.dueDate, c.productName, brand.name))}>Recordar</a>
                    ) : <span className="tiny muted">Sin WhatsApp</span>}
                  </td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </div>

        <div className="card">
          <div className="card-h"><h2>Plan de {monthLabel(month)}</h2><Link href="/plan" className="small muted">Abrir plan →</Link></div>
          {!plan ? (
            <div className="empty">Aún no hay meta para este mes.<div style={{ marginTop: 10 }}><Link className="btn honey sm" href="/plan">Definir meta</Link></div></div>
          ) : (
            <div className="stack">
              <div className="row between"><span className="muted">Meta de ventas</span><b>{plan.salesGoal.toLocaleString("es-CO")}</b></div>
              <div className="row between"><span className="muted">Videos necesarios</span><b>{needed}</b></div>
              <div>
                <div className="row between small"><span>Guiones creados</span><span>{scr.total}/{needed}</span></div>
                <div className="progress"><div style={{ width: `${Math.min(100, (scr.total / Math.max(1, needed)) * 100)}%` }} /></div>
              </div>
              <div>
                <div className="row between small"><span>Videos grabados</span><span>{scr.grabados}/{needed}</span></div>
                <div className="progress"><div style={{ width: `${Math.min(100, (scr.grabados / Math.max(1, needed)) * 100)}%` }} /></div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h"><h2>Embudo de creadoras</h2></div>
          <div className="stack" style={{ gap: 8 }}>
            {STAGES.map((s) => (
              <div key={s.key} className="row" style={{ flexWrap: "nowrap" }}>
                <span style={{ width: 150 }} className="small">{s.label}</span>
                <div className="progress" style={{ flex: 1 }}><div style={{ width: `${totalCreators ? (count(s.key) / totalCreators) * 100 : 0}%`, background: s.color }} /></div>
                <b style={{ width: 28, textAlign: "right" }}>{count(s.key)}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-h"><h2>Ranking de afiliados · {monthLabel(month)}</h2><Link href="/afiliados" className="small muted">Ver todos →</Link></div>
          {top.length === 0 ? <div className="empty">Todavía no hay ventas confirmadas este mes.</div> : (
            <table><tbody>
              {top.map((a, i) => (
                <tr key={a.id}><td style={{ width: 30 }} className="bold">{["🥇", "🥈", "🥉"][i] ?? i + 1}</td><td><Link href={`/afiliados/${a.id}`} className="bold">{a.name}</Link></td><td>{a.n} ventas</td><td style={{ textAlign: "right" }}>{cop(a.com)}</td></tr>
              ))}
            </tbody></table>
          )}
        </div>
      </div>
    </div>
  );
}
