import Link from "next/link";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { ACTIVE_STAGES, STAGES, cop, fmtDate, stageColor, stageLabel, todayISO } from "@/lib/utils";
import Kanban, { KCard } from "@/components/Kanban";

export default async function CrmPage({ searchParams }: { searchParams: Promise<{ q?: string; vista?: string }> }) {
  const { q = "", vista = "tablero" } = await searchParams;
  const brand = await currentBrand();
  const sql = await db();
  const today = todayISO();
  const in2 = new Date(Date.parse(today) + 2 * 86400000).toISOString().slice(0, 10);
  const like = `%${q}%`;
  const rows = await sql`
    select c.*, p.name as product_name,
      (select count(*)::int from scripts s where s.creator_id = c.id) as scripts
    from creators c left join products p on p.id = c.product_id
    where c.brand_id = ${brand.id}
      ${q ? sql`and (c.name ilike ${like} or c.city ilike ${like} or c.whatsapp ilike ${like} or c.instagram ilike ${like} or c.tiktok ilike ${like})` : sql``}
    order by c.updated_at desc`;

  const cards: KCard[] = rows.map((c) => {
    const active = ACTIVE_STAGES.includes(c.stage);
    return {
      id: c.id,
      name: c.name,
      city: c.city,
      whatsapp: c.whatsapp,
      productName: c.productName,
      dueDate: c.dueDate,
      stage: c.stage,
      late: active && !!c.dueDate && c.dueDate < today,
      soon: active && !!c.dueDate && c.dueDate >= today && c.dueDate <= in2,
      scripts: c.scripts,
      contractSigned: c.contractSigned,
    };
  });
  const late = cards.filter((c) => c.late).length;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar">
        <div>
          <h1>Creadoras</h1>
          <p className="sub">{rows.length} en {brand.name}{late ? ` · ${late} atrasada${late > 1 ? "s" : ""}` : ""}. Arrastra las tarjetas para cambiar de etapa.</p>
        </div>
        <div className="row">
          <form className="row" style={{ gap: 6 }}>
            <input type="hidden" name="vista" value={vista} />
            <input name="q" defaultValue={q} placeholder="Buscar nombre, ciudad, @…" style={{ width: 220 }} />
          </form>
          <div className="tabs">
            <Link href={`/crm?vista=tablero&q=${encodeURIComponent(q)}`} className={vista !== "lista" ? "on" : ""}>Tablero</Link>
            <Link href={`/crm?vista=lista&q=${encodeURIComponent(q)}`} className={vista === "lista" ? "on" : ""}>Lista</Link>
          </div>
          <Link className="btn honey" href="/crm/nueva">+ Nueva creadora</Link>
        </div>
      </div>

      {rows.length === 0 && !q ? (
        <div className="card empty">
          <h2>Aún no hay creadoras en {brand.name}</h2>
          <p className="muted" style={{ margin: "6px 0 14px" }}>Agrega la primera y empieza a mover su proceso por etapas.</p>
          <Link className="btn honey" href="/crm/nueva">+ Agregar creadora</Link>
        </div>
      ) : vista === "lista" ? (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>Creadora</th><th>Etapa</th><th>Producto</th><th>Entrega</th><th>Tarifa</th><th>Contrato</th></tr></thead>
            <tbody>
              {rows.map((c) => {
                const card = cards.find((x) => x.id === c.id)!;
                return (
                  <tr key={c.id}>
                    <td><Link className="bold" href={`/crm/${c.id}`}>{c.name}</Link><div className="tiny muted">{[c.city, c.instagram || c.tiktok].filter(Boolean).join(" · ")}</div></td>
                    <td><span className="badge"><span className="dot" style={{ background: stageColor(c.stage) }} />{stageLabel(c.stage)}</span></td>
                    <td>{c.productName || <span className="muted">—</span>}</td>
                    <td>{card.late ? <span className="badge red">{fmtDate(c.dueDate)}</span> : card.soon ? <span className="badge amber">{fmtDate(c.dueDate)}</span> : fmtDate(c.dueDate)}</td>
                    <td>{c.rate ? cop(c.rate) : "—"}</td>
                    <td>{c.contractSigned ? <span className="badge green">Firmado</span> : <span className="badge">Pendiente</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Kanban stages={STAGES.map((s) => ({ ...s }))} cards={cards} />
      )}
    </div>
  );
}
