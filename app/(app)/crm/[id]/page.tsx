import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { addActivity, deleteCreator, logWhatsapp, updateCreator } from "@/app/actions/crm";
import CreatorForm from "@/components/CreatorForm";
import { ConfirmSubmit, Submit, WaButton } from "@/components/Client";
import { ACTIVE_STAGES, cop, fmtDate, scriptStatusColor, scriptStatusLabel, stageColor, stageLabel, todayISO, waLink } from "@/lib/utils";
import { msgLate, msgProductSent, msgReminder, msgScript, msgWelcome } from "@/lib/messages";

export default async function CreatorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params;
  const { ok } = await searchParams;
  const brand = await currentBrand();
  const sql = await db();
  const [c] = await sql`select c.*, p.name as product_name from creators c left join products p on p.id = c.product_id where c.id = ${id}`;
  if (!c) notFound();
  const [products, activities, scripts, [salesAgg]] = await Promise.all([
    sql`select id, name from products where brand_id = ${c.brandId} order by name`,
    sql`select * from activities where creator_id = ${id} order by created_at desc limit 60`,
    sql`select * from scripts where creator_id = ${id} order by created_at desc`,
    sql`select count(*)::int as n, coalesce(sum(amount),0)::int as total from sales where creator_id = ${id} and status = 'CONFIRMADA'`,
  ]);
  const today = todayISO();
  const late = ACTIVE_STAGES.includes(c.stage) && c.dueDate && c.dueDate < today;
  const approved = scripts.find((s) => ["APROBADO", "ENVIADO"].includes(s.status));
  const wa = (text: string, what: string) => ({ href: waLink(c.whatsapp, text), onSend: logWhatsapp.bind(null, id, what) });

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar">
        <div>
          <Link href="/crm" className="small muted">← Creadoras</Link>
          <h1 style={{ marginTop: 6 }}>{c.name}</h1>
          <div className="row" style={{ marginTop: 6 }}>
            <span className="badge"><span className="dot" style={{ background: stageColor(c.stage) }} />{stageLabel(c.stage)}</span>
            {late && <span className="badge red">Entrega atrasada ({fmtDate(c.dueDate)})</span>}
            {c.contractSigned ? <span className="badge green">Contrato firmado</span> : <span className="badge">Sin contrato</span>}
            {c.rate > 0 && <span className="badge">{cop(c.rate)} / video</span>}
          </div>
        </div>
      </div>
      {ok && <div className="alert ok">Cambios guardados.</div>}

      <div className="side-layout">
        <CreatorForm action={updateCreator} products={products as any} c={c} submitLabel="Guardar cambios" />

        <div className="stack" style={{ gap: 16 }}>
          <div className="card stack">
            <h2>WhatsApp</h2>
            {!c.whatsapp ? <p className="muted small">Agrega su número para escribirle con un clic.</p> : (
              <div className="stack" style={{ gap: 8 }}>
                <WaButton className="btn wa full" label="Primer contacto" {...wa(msgWelcome(c.name, brand.name), "primer contacto")} />
                <WaButton className="btn wa full" label="Avisar producto enviado" {...wa(msgProductSent(c.name, c.productName, c.trackingNumber), "aviso de producto enviado")} />
                {approved && <WaButton className="btn wa full" label="Enviar guion aprobado" {...wa(msgScript(c.name, approved as any, c.dueDate), `guion “${approved.title}”`)} />}
                {c.dueDate && (late
                  ? <WaButton className="btn wa full" label="Reclamar entrega atrasada" {...wa(msgLate(c.name, c.dueDate, brand.name), "reclamo de entrega atrasada")} />
                  : <WaButton className="btn wa full" label="Recordar entrega" {...wa(msgReminder(c.name, c.dueDate, c.productName, brand.name), "recordatorio de entrega")} />)}
                <a className="btn ghost full" href={waLink(c.whatsapp, "")} target="_blank" rel="noreferrer">Abrir chat</a>
              </div>
            )}
          </div>

          <div className="card stack">
            <div className="row between"><h2>Guiones</h2><Link className="btn ghost sm" href={`/guiones?nuevo=1&creadora=${id}`}>+ Guion</Link></div>
            {scripts.length === 0 ? <p className="muted small">Sin guiones asignados.</p> : scripts.map((s) => (
              <Link key={s.id} href={`/guiones/${s.id}`} className="row between" style={{ flexWrap: "nowrap" }}>
                <span className="small bold" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
                <span className="badge"><span className="dot" style={{ background: scriptStatusColor(s.status) }} />{scriptStatusLabel(s.status)}</span>
              </Link>
            ))}
            {salesAgg.n > 0 && <p className="small muted">Ventas atribuidas: <b>{salesAgg.n}</b> ({cop(salesAgg.total)})</p>}
          </div>

          <div className="card stack">
            <h2>Historial</h2>
            <form action={addActivity} className="row" style={{ flexWrap: "nowrap" }}>
              <input type="hidden" name="id" value={id} />
              <input name="text" placeholder="Agregar nota…" required />
              <Submit className="btn sm" pendingText="…">Agregar</Submit>
            </form>
            <div className="timeline">
              {activities.map((a) => (
                <div key={a.id} className="tl">
                  <span className="b" />
                  <div>
                    <div className="small">{a.text}</div>
                    <div className="tiny muted">{a.author} · {new Date(a.createdAt).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" })}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form action={deleteCreator}>
            <input type="hidden" name="id" value={id} />
            <ConfirmSubmit message={`¿Eliminar a ${c.name} y todo su historial?`}>Eliminar creadora</ConfirmSubmit>
          </form>
        </div>
      </div>
    </div>
  );
}
