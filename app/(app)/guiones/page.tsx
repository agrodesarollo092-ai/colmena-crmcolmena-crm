import Link from "next/link";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { createScript } from "@/app/actions/plan";
import { Submit } from "@/components/Client";
import { ANGLES, SCRIPT_STATUS, currentMonth, monthLabel, scriptStatusColor, scriptStatusLabel, weeksOfMonth } from "@/lib/utils";

export default async function ScriptsPage({ searchParams }: { searchParams: Promise<{ estado?: string; mes?: string; nuevo?: string; creadora?: string }> }) {
  const sp = await searchParams;
  const brand = await currentBrand();
  const sql = await db();
  const month = sp.mes ?? currentMonth();
  const estado = sp.estado ?? "";
  const [rows, products, creators, counts] = await Promise.all([
    sql`select s.*, p.name as product_name, c.name as creator_name from scripts s
        left join products p on p.id = s.product_id left join creators c on c.id = s.creator_id
        where s.brand_id = ${brand.id}
        ${month !== "todos" ? sql`and s.month = ${month}` : sql``}
        ${estado ? sql`and s.status = ${estado}` : sql``}
        order by s.week, s.updated_at desc limit 300`,
    sql`select id, name from products where brand_id = ${brand.id} and active order by name`,
    sql`select id, name from creators where brand_id = ${brand.id} order by name`,
    sql`select status, count(*)::int as n from scripts where brand_id = ${brand.id} ${month !== "todos" ? sql`and month = ${month}` : sql``} group by status`,
  ]);
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ mes: month, estado, ...o }).toString();
  const hasAI = !!process.env.ANTHROPIC_API_KEY;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar">
        <div><h1>Guiones</h1><p className="sub">{brand.name} · se revisan contra las reglas de la marca y las políticas de Meta antes de aprobar.</p></div>
        <div className="row">
          <div className="tabs">
            <Link href={qs({ mes: currentMonth() })} className={month === currentMonth() ? "on" : ""}>{monthLabel(currentMonth())}</Link>
            <Link href={qs({ mes: "todos" })} className={month === "todos" ? "on" : ""}>Todos</Link>
          </div>
        </div>
      </div>

      <div className="tabs">
        <Link href={qs({ estado: "" })} className={!estado ? "on" : ""}>Todos ({counts.reduce((a, c) => a + c.n, 0)})</Link>
        {SCRIPT_STATUS.map((s) => <Link key={s.key} href={qs({ estado: s.key })} className={estado === s.key ? "on" : ""}>{s.label} ({counts.find((c) => c.status === s.key)?.n ?? 0})</Link>)}
      </div>

      <details className="card" open={!!sp.nuevo}>
        <summary className="row between"><h2>+ Nuevo guion</h2><span className="small muted">Déjalo vacío y se escribe solo con la voz de la marca</span></summary>
        <form action={createScript} className="stack" style={{ marginTop: 14 }}>
          <div className="fgrid">
            <label className="f full">Título<input name="title" placeholder="Ej: Viresta · testimonio cafetero" /></label>
            <label className="f">Producto<select name="productId"><option value="">—</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label className="f">Creadora<select name="creatorId" defaultValue={sp.creadora ?? ""}><option value="">— Sin asignar —</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="f">Ángulo<select name="angle">{ANGLES.map((a) => <option key={a}>{a}</option>)}</select></label>
            <label className="f">Mes y semana
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <input name="month" defaultValue={currentMonth()} style={{ width: 110 }} />
                <select name="week">{weeksOfMonth(currentMonth()).map((w) => <option key={w.n} value={w.n}>Semana {w.n}</option>)}</select>
              </div>
            </label>
            <label className="f full">Gancho (opcional)<input name="hook" /></label>
            <label className="f full">Desarrollo (opcional)<textarea name="body" /></label>
            <label className="f full">Cierre / llamado a la acción (opcional)<input name="cta" /></label>
          </div>
          {hasAI && <label className="check"><input type="checkbox" name="ai" defaultChecked /> Escribir con IA si lo dejo vacío</label>}
          <div><Submit className="btn honey" pendingText="Creando…">Crear guion</Submit></div>
        </form>
      </details>

      <div className="card table-wrap">
        {rows.length === 0 ? <div className="empty">No hay guiones con este filtro. Créalos aquí o desde el <Link href="/plan" className="bold">Plan del mes</Link>.</div> : (
          <table>
            <thead><tr><th>Guion</th><th>Creadora</th><th>Semana</th><th>Estado</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/guiones/${s.id}`} className="bold">{s.title}</Link><div className="tiny muted" style={{ maxWidth: 460, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.hook}</div></td>
                <td>{s.creatorName || <span className="muted">Sin asignar</span>}</td>
                <td>{s.week ? `S${s.week}` : "—"}{s.month && month === "todos" ? <span className="tiny muted"> · {s.month}</span> : null}</td>
                <td><span className="badge"><span className="dot" style={{ background: scriptStatusColor(s.status) }} />{scriptStatusLabel(s.status)}</span></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}
