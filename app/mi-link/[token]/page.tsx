import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { baseUrl } from "@/lib/url";
import { CopyButton } from "@/components/Client";
import { cop, currentMonth, fmtDate, monthLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

export default async function MyLink({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ nuevo?: string; ya?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const sql = await db();
  const [a] = await sql`select a.*, b.name as brand_name, b.color from affiliates a join brands b on b.id = a.brand_id where a.portal_token = ${token}`;
  if (!a) notFound();
  const month = currentMonth();
  const base = await baseUrl();
  const [sales, bonuses, products, [k], ranking] = await Promise.all([
    sql`select date, order_ref, amount, status, commission, paid from sales where affiliate_id = ${a.id} order by date desc limit 100`,
    sql`select * from bonuses where affiliate_id = ${a.id} order by date desc`,
    sql`select id, name from products where brand_id = ${a.brandId} and active and url <> '' order by name`,
    sql`select count(*)::int as n from clicks where affiliate_id = ${a.id}`,
    sql`select a.id, count(s.id)::int as n from affiliates a left join sales s on s.affiliate_id = a.id and s.status = 'CONFIRMADA' and to_char(s.date,'YYYY-MM') = ${month}
        where a.brand_id = ${a.brandId} group by a.id order by n desc`,
  ]);
  const link = `${base}/r/${a.code}`;
  const conf = sales.filter((s) => s.status === "CONFIRMADA");
  const earned = conf.reduce((t, s) => t + s.commission, 0) + bonuses.reduce((t, b) => t + b.amount, 0);
  const pendingPay = conf.filter((s) => !s.paid).reduce((t, s) => t + s.commission, 0) + bonuses.filter((b) => !b.paid).reduce((t, b) => t + b.amount, 0);
  const myRank = ranking.findIndex((r) => r.id === a.id) + 1;
  const myMonth = ranking.find((r) => r.id === a.id)?.n ?? 0;
  const st: Record<string, string> = { PENDIENTE: "En camino", CONFIRMADA: "Entregada ✓", CANCELADA: "Cancelada" };

  return (
    <div style={{ minHeight: "100vh" }}>
      <div className="public-hero" style={{ background: `linear-gradient(160deg, #17191d 30%, ${a.color})` }}>
        <p style={{ opacity: 0.8 }}>{a.brandName} · Afiliados</p>
        <h1 style={{ fontSize: 28, marginTop: 6 }}>Hola, {a.name.split(" ")[0]} 👋</h1>
      </div>
      <div className="public-wrap stack" style={{ gap: 14, maxWidth: 640 }}>
        {sp.nuevo && <div className="alert ok">¡Listo! Ya eres afiliada. Guarda esta página en favoritos: aquí verás tus ventas.</div>}
        {sp.ya && <div className="alert info">Ya estabas inscrita con ese WhatsApp. Este es tu panel.</div>}
        <div className="card stack">
          <h2>Tu link</h2>
          <div className="row" style={{ flexWrap: "nowrap" }}><input readOnly value={link} className="mono" /><CopyButton text={link} className="btn honey sm" /></div>
          {products.map((p) => { const l = `${link}?p=${p.id}`; return <div key={p.id} className="row" style={{ flexWrap: "nowrap" }}><span className="small" style={{ minWidth: 120 }}>{p.name}</span><input readOnly value={l} className="mono" /><CopyButton text={l} /></div>; })}
          <a className="btn wa" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Mira esto 👉 ${link}`)}`}>Compartir por WhatsApp</a>
        </div>
        <div className="grid g2 keep">
          <div className="card stat"><div className="l">Ganado</div><div className="v">{cop(earned)}</div><div className="d muted">{a.commissionPct}% por venta entregada</div></div>
          <div className="card stat"><div className="l">Por recibir</div><div className="v">{cop(pendingPay)}</div></div>
          <div className="card stat"><div className="l">Clics en tu link</div><div className="v">{k.n}</div></div>
          <div className="card stat"><div className="l">Ranking {monthLabel(month)}</div><div className="v">{myMonth > 0 ? `#${myRank}` : "—"}</div><div className="d muted">{myMonth} ventas este mes</div></div>
        </div>
        <div className="card">
          <div className="card-h"><h2>Tus ventas</h2></div>
          {sales.length === 0 ? <div className="empty">Aún no hay ventas. ¡Comparte tu link!</div> : (
            <div className="table-wrap"><table><tbody>{sales.map((s, i) => (
              <tr key={i}><td style={{ whiteSpace: "nowrap" }}>{fmtDate(s.date)}</td><td>{cop(s.amount)}</td><td><span className={"badge " + (s.status === "CONFIRMADA" ? "green" : s.status === "CANCELADA" ? "red" : "amber")}>{st[s.status]}</span></td><td style={{ textAlign: "right" }}>{s.status === "CONFIRMADA" ? cop(s.commission) : "—"}{s.paid ? <div className="tiny muted">Pagada</div> : null}</td></tr>
            ))}</tbody></table></div>
          )}
        </div>
        {bonuses.length > 0 && (
          <div className="card stack"><h2>Bonos</h2>{bonuses.map((b) => <div key={b.id} className="row between"><span>{b.reason || "Bono"} · <span className="muted small">{fmtDate(b.date)}</span></span><b>{cop(b.amount)}{b.paid ? " ✓" : ""}</b></div>)}</div>
        )}
      </div>
    </div>
  );
}
