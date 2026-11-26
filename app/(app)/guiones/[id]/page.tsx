import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { deleteScript, markScriptSent, regenerateScript, setScriptStatus, updateScript } from "@/app/actions/plan";
import { ConfirmSubmit, CopyButton, Submit, WaButton } from "@/components/Client";
import { ANGLES, fmtDate, scriptStatusColor, scriptStatusLabel, waLink, weeksOfMonth } from "@/lib/utils";
import { reviewScript } from "@/lib/scripts";
import { msgScript } from "@/lib/messages";

export default async function ScriptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params;
  const { ok } = await searchParams;
  const brand = await currentBrand();
  const sql = await db();
  const [s] = await sql`select s.*, c.name as creator_name, c.whatsapp, c.due_date from scripts s left join creators c on c.id = s.creator_id where s.id = ${id}`;
  if (!s) notFound();
  const [products, creators] = await Promise.all([
    sql`select id, name from products where brand_id = ${s.brandId} order by name`,
    sql`select id, name from creators where brand_id = ${s.brandId} order by name`,
  ]);
  const issues = reviewScript(`${s.hook}\n${s.body}\n${s.cta}`, brand.bannedWords, brand.rules);
  const blocked = issues.some((i) => i.level === "prohibido");
  const fullText = msgScript(s.creatorName || "", s as any, s.dueDate);
  const hasAI = !!process.env.ANTHROPIC_API_KEY;
  const weeks = s.month && /^\d{4}-\d{2}$/.test(s.month) ? weeksOfMonth(s.month) : weeksOfMonth(new Date().toISOString().slice(0, 7));

  const StatusBtn = ({ status, label, cls = "btn sm", feedback = false }: { status: string; label: string; cls?: string; feedback?: boolean }) => (
    <form action={setScriptStatus} className={feedback ? "stack" : ""} style={feedback ? { gap: 6, width: "100%" } : {}}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      {feedback && <textarea name="feedback" placeholder="¿Qué hay que corregir?" required style={{ minHeight: 60 }} />}
      <Submit className={cls} pendingText="…">{label}</Submit>
    </form>
  );

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar">
        <div>
          <Link href="/guiones" className="small muted">← Guiones</Link>
          <h1 style={{ marginTop: 6 }}>{s.title}</h1>
          <div className="row" style={{ marginTop: 6 }}>
            <span className="badge"><span className="dot" style={{ background: scriptStatusColor(s.status) }} />{scriptStatusLabel(s.status)}</span>
            {s.creatorName && <Link href={`/crm/${s.creatorId}`} className="badge blue">{s.creatorName}</Link>}
            {s.week > 0 && <span className="badge">Semana {s.week} · {s.month}</span>}
          </div>
        </div>
      </div>
      {ok === "1" && <div className="alert ok">Guion guardado.</div>}
      {ok === "nuevo" && <div className="alert ok">Se escribió una nueva versión.</div>}
      {s.feedback && s.status === "RECHAZADO" && <div className="alert warn"><b>Correcciones:</b>&nbsp;{s.feedback}</div>}

      <div className="side-layout">
        <form action={updateScript} className="card stack">
          <input type="hidden" name="id" value={id} />
          <div className="fgrid">
            <label className="f full">Título<input name="title" defaultValue={s.title} /></label>
            <label className="f">Producto<select name="productId" defaultValue={s.productId ?? ""}><option value="">—</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label className="f">Creadora<select name="creatorId" defaultValue={s.creatorId ?? ""}><option value="">— Sin asignar —</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="f">Ángulo<select name="angle" defaultValue={s.angle}>{[...new Set([s.angle, ...ANGLES])].filter(Boolean).map((a) => <option key={a}>{a}</option>)}</select></label>
            <label className="f">Mes y semana
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <input name="month" defaultValue={s.month} style={{ width: 110 }} />
                <select name="week" defaultValue={String(s.week)}><option value="0">—</option>{weeks.map((w) => <option key={w.n} value={w.n}>Semana {w.n}</option>)}</select>
              </div>
            </label>
            <label className="f full">Gancho (primeros 3 segundos)<textarea name="hook" defaultValue={s.hook} style={{ minHeight: 60 }} /></label>
            <label className="f full">Desarrollo<textarea name="body" defaultValue={s.body} style={{ minHeight: 170 }} /></label>
            <label className="f full">Cierre / llamado a la acción<textarea name="cta" defaultValue={s.cta} style={{ minHeight: 60 }} /></label>
            <label className="f full">Link del video grabado<input name="videoUrl" defaultValue={s.videoUrl} placeholder="https://drive.google.com/…" /></label>
          </div>
          <div className="row"><Submit className="btn honey">Guardar</Submit></div>
        </form>

        <div className="stack" style={{ gap: 16 }}>
          <div className="card stack">
            <h2>Revisión automática</h2>
            {issues.length === 0 ? <div className="alert ok">Sin alertas: cumple las reglas de la marca y no tiene frases de riesgo para Meta.</div> : (
              <div className="stack" style={{ gap: 6 }}>
                {issues.map((i, k) => <div key={k} className={"alert " + (i.level === "prohibido" ? "bad" : "warn")} style={{ fontSize: 13 }}>{i.text}</div>)}
              </div>
            )}
            {brand.rules && <details><summary className="small">Ver reglas de {brand.name}</summary><p className="small muted" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{brand.rules}</p></details>}
          </div>

          <div className="card stack">
            <h2>Siguiente paso</h2>
            {s.status === "BORRADOR" && <StatusBtn status="EN_REVISION" label="Enviar a revisión de la marca" cls="btn honey full" />}
            {(s.status === "EN_REVISION" || s.status === "RECHAZADO") && (
              <>
                {blocked ? <div className="alert bad small">Quita las palabras prohibidas antes de aprobar.</div> : <StatusBtn status="APROBADO" label="✓ Aprobar guion" cls="btn honey full" />}
                <details><summary className="small">Pedir cambios</summary><div style={{ marginTop: 8 }}><StatusBtn status="RECHAZADO" label="Devolver con correcciones" cls="btn ghost sm" feedback /></div></details>
              </>
            )}
            {s.status === "APROBADO" && (s.whatsapp ? (
              <WaButton className="btn wa full" label={`Enviar a ${s.creatorName?.split(" ")[0]} por WhatsApp`} href={waLink(s.whatsapp, fullText)} onSend={markScriptSent.bind(null, id)} />
            ) : <div className="alert info small">Asigna una creadora con WhatsApp para enviárselo, o copia el texto.</div>)}
            {s.status === "APROBADO" && <StatusBtn status="ENVIADO" label="Marcar como enviado" cls="btn ghost sm" />}
            {s.status === "ENVIADO" && <StatusBtn status="GRABADO" label="La creadora entregó el video" cls="btn honey full" />}
            {s.status === "GRABADO" && (
              <>
                {s.videoUrl ? <a className="btn ghost full" href={s.videoUrl} target="_blank" rel="noreferrer">Ver video</a> : <p className="small muted">Pega el link del video en el formulario para revisarlo.</p>}
                <StatusBtn status="PUBLICADO" label="Aprobar para publicar / pautar" cls="btn honey full" />
                <details><summary className="small">Pedir que lo regrabe</summary><div style={{ marginTop: 8 }}><StatusBtn status="ENVIADO" label="Devolver a la creadora" cls="btn ghost sm" feedback /></div></details>
              </>
            )}
            {s.status === "PUBLICADO" && <div className="alert ok small">Publicado. Registra sus ventas en Afiliados → Ventas eligiendo esta creadora.</div>}
            <div className="row">
              <CopyButton text={fullText} label="Copiar texto" />
              <form action={regenerateScript}>
                <input type="hidden" name="id" value={id} />
                {hasAI && <input type="hidden" name="ai" value="on" />}
                <Submit className="btn ghost sm" pendingText="Escribiendo…">↻ Otra versión</Submit>
              </form>
            </div>
            {s.dueDate && <p className="tiny muted">Entrega de la creadora: {fmtDate(s.dueDate)}</p>}
          </div>

          <div className="card stack">
            <h2>Vista previa</h2>
            <div className="script-box small">
              <div className="k">Gancho</div>{s.hook}
              <div className="k" style={{ marginTop: 10 }}>Desarrollo</div>{s.body}
              <div className="k" style={{ marginTop: 10 }}>Cierre</div>{s.cta}
            </div>
          </div>

          <form action={deleteScript}>
            <input type="hidden" name="id" value={id} />
            <ConfirmSubmit message="¿Eliminar este guion?">Eliminar guion</ConfirmSubmit>
          </form>
        </div>
      </div>
    </div>
  );
}
