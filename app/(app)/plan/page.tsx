import Link from "next/link";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { generateMonthScripts, savePlan } from "@/app/actions/plan";
import { Submit } from "@/components/Client";
import { currentMonth, fmtDate, monthLabel, scriptStatusColor, shiftMonth, weeksOfMonth, SCRIPT_STATUS } from "@/lib/utils";

const STEPS = ["Meta del mes", "Guiones", "Aprobación de la marca", "Grabación de la creadora", "Revisión antes de publicar", "Ventas reales → siguiente mes"];

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ mes?: string; ok?: string; n?: string; error?: string }> }) {
  const sp = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.mes || "") ? sp.mes! : currentMonth();
  const brand = await currentBrand();
  const sql = await db();
  const [[plan], scripts, creators, [real], [prevReal]] = await Promise.all([
    sql`select * from monthly_plans where brand_id = ${brand.id} and month = ${month}`,
    sql`select s.id, s.title, s.status, s.week, s.creator_id, c.name as creator_name from scripts s left join creators c on c.id = s.creator_id where s.brand_id = ${brand.id} and s.month = ${month} order by s.week, s.created_at`,
    sql`select id, name, videos_per_month, stage from creators where brand_id = ${brand.id} and stage not in ('PROSPECTO','CONTACTADA') order by name`,
    sql`select count(*)::int as n from sales where brand_id = ${brand.id} and status = 'CONFIRMADA' and to_char(date,'YYYY-MM') = ${month}`,
    sql`select count(*)::int as n from sales where brand_id = ${brand.id} and status = 'CONFIRMADA' and to_char(date,'YYYY-MM') = ${shiftMonth(month, -1)}`,
  ]);
  const weeks = weeksOfMonth(month);
  const needed = plan ? Math.ceil(plan.salesGoal / Math.max(0.1, plan.salesPerVideo)) : 0;
  const perWeek = weeks.map((w, i) => Math.floor(needed / weeks.length) + (i < needed % weeks.length ? 1 : 0));
  const capacity = creators.reduce((a, c) => a + (c.videosPerMonth || 0), 0);
  const done = scripts.filter((s) => ["GRABADO", "PUBLICADO"].includes(s.status)).length;
  const hasAI = !!process.env.ANTHROPIC_API_KEY;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar">
        <div>
          <h1>Plan de {monthLabel(month)}</h1>
          <p className="sub">{brand.name}: de la meta de ventas a los videos de cada semana.</p>
        </div>
        <div className="row">
          <Link className="btn ghost sm" href={`/plan?mes=${shiftMonth(month, -1)}`}>← {monthLabel(shiftMonth(month, -1))}</Link>
          <Link className="btn ghost sm" href={`/plan?mes=${shiftMonth(month, 1)}`}>{monthLabel(shiftMonth(month, 1))} →</Link>
        </div>
      </div>

      {sp.ok === "1" && <div className="alert ok">Meta guardada.</div>}
      {sp.ok === "generados" && <div className="alert ok">Se crearon {sp.n} guiones en borrador. Revísalos y apruébalos en Guiones.</div>}
      {sp.ok === "completo" && <div className="alert info">Ya tienes todos los guiones que pide la meta de este mes.</div>}
      {sp.error === "plan" && <div className="alert bad">Primero guarda la meta del mes.</div>}

      <div className="row" style={{ gap: 6 }}>
        {STEPS.map((s, i) => <span key={s} className="badge" style={{ padding: "5px 10px" }}><b>{i + 1}</b> {s}</span>)}
      </div>

      <div className="grid g2">
        <form action={savePlan} className="card stack">
          <h2>1 · Meta del mes</h2>
          <input type="hidden" name="month" value={month} />
          <div className="fgrid">
            <label className="f">Meta de ventas (unidades/pedidos)<input name="salesGoal" inputMode="numeric" defaultValue={plan?.salesGoal ?? ""} placeholder="300" required /></label>
            <label className="f">Ventas que trae un video (promedio)<input name="salesPerVideo" inputMode="decimal" defaultValue={plan?.salesPerVideo ?? 5} /></label>
            <label className="f full">Notas / enfoque del mes<textarea name="notes" defaultValue={plan?.notes ?? ""} placeholder="Ej: empujar Viresta para la siembra, probar ángulo testimonio…" /></label>
          </div>
          <p className="small muted">Tip: “ventas por video” sale de tus meses anteriores. El mes pasado se confirmaron <b>{prevReal.n}</b> ventas por afiliados.</p>
          <Submit className="btn honey">Guardar meta</Submit>
        </form>

        <div className="card stack">
          <h2>Resultado</h2>
          {!plan ? <div className="empty">Guarda una meta para calcular cuántos videos necesitas.</div> : (
            <>
              <div className="grid g3">
                <div className="stat"><div className="l">Videos necesarios</div><div className="v">{needed}</div></div>
                <div className="stat"><div className="l">Capacidad creadoras</div><div className="v">{capacity}</div></div>
                <div className="stat"><div className="l">Grabados</div><div className="v">{done}</div></div>
              </div>
              {capacity < needed && <div className="alert warn">Te faltan {needed - capacity} videos de capacidad: suma creadoras o sube sus videos al mes.</div>}
              <div>
                <div className="row between small"><span>Ventas reales confirmadas</span><span>{real.n} / {plan.salesGoal}</span></div>
                <div className="progress"><div style={{ width: `${Math.min(100, (real.n / Math.max(1, plan.salesGoal)) * 100)}%` }} /></div>
              </div>
              <form action={generateMonthScripts} className="stack" style={{ gap: 8 }}>
                <input type="hidden" name="month" value={month} />
                {hasAI && <label className="check"><input type="checkbox" name="ai" defaultChecked /> Escribir con IA usando la voz de la marca</label>}
                <Submit className="btn" pendingText="Creando guiones…">2 · Crear guiones que faltan ({Math.max(0, needed - scripts.length)})</Submit>
                <p className="tiny muted">Los reparte por semana y entre las creadoras activas, rotando productos y ángulos.</p>
              </form>
            </>
          )}
        </div>
      </div>

      {plan && (
        <div className="card stack">
          <div className="card-h"><h2>Semanas</h2><Link className="small muted" href="/guiones">Ver todos los guiones →</Link></div>
          <div className="week-grid">
            {weeks.map((w, i) => {
              const ws = scripts.filter((s) => s.week === w.n);
              return (
                <div key={w.n} className="week stack" style={{ gap: 8 }}>
                  <div className="row between"><b>Semana {w.n}</b><span className="tiny muted">{fmtDate(w.start).slice(0, -5)} – {fmtDate(w.end).slice(0, -5)}</span></div>
                  <div><span className="big">{ws.length}</span><span className="muted"> / {perWeek[i]} videos</span></div>
                  <div className="row" style={{ gap: 4 }}>
                    {SCRIPT_STATUS.map((st) => {
                      const n = ws.filter((s) => s.status === st.key).length;
                      return n ? <span key={st.key} className="badge"><span className="dot" style={{ background: st.color }} />{n} {st.label.toLowerCase()}</span> : null;
                    })}
                  </div>
                  <div className="stack" style={{ gap: 4 }}>
                    {ws.slice(0, 8).map((s) => (
                      <Link key={s.id} href={`/guiones/${s.id}`} className="tiny" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span style={{ width: 7, height: 7, borderRadius: 9, background: scriptStatusColor(s.status), flexShrink: 0 }} />
                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.creatorName ? s.creatorName.split(" ")[0] + " · " : ""}{s.title}</span>
                      </Link>
                    ))}
                    {ws.length > 8 && <span className="tiny muted">+{ws.length - 8} más</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {plan && (
        <div className="card">
          <div className="card-h"><h2>Reparto por creadora</h2></div>
          {creators.length === 0 ? <div className="empty">No hay creadoras activas (con contrato o más adelante en el proceso). <Link href="/crm" className="bold">Ir al CRM</Link></div> : (
            <div className="table-wrap"><table>
              <thead><tr><th>Creadora</th><th>Capacidad/mes</th><th>Guiones asignados</th><th>Aprobados</th><th>Grabados</th></tr></thead>
              <tbody>{creators.map((c) => {
                const cs = scripts.filter((s) => s.creatorId === c.id);
                return (
                  <tr key={c.id}>
                    <td><Link href={`/crm/${c.id}`} className="bold">{c.name}</Link></td>
                    <td>{c.videosPerMonth}</td>
                    <td>{cs.length > c.videosPerMonth ? <span className="badge red">{cs.length}</span> : cs.length}</td>
                    <td>{cs.filter((s) => ["APROBADO", "ENVIADO", "GRABADO", "PUBLICADO"].includes(s.status)).length}</td>
                    <td>{cs.filter((s) => ["GRABADO", "PUBLICADO"].includes(s.status)).length}</td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          )}
        </div>
      )}
    </div>
  );
}
