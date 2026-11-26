import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { baseUrl } from "@/lib/url";
import { addBonus, deleteAffiliate, deleteBonus, registerSale, toggleBonusPaid, updateAffiliate } from "@/app/actions/affiliates";
import { ConfirmSubmit, CopyButton, Submit } from "@/components/Client";
import SalesTable from "@/components/SalesTable";
import { cop, fmtDate, todayISO, waLink } from "@/lib/utils";
import { msgAffiliate } from "@/lib/messages";

export default async function AffiliatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params;
  const { ok } = await searchParams;
  const brand = await currentBrand();
  const sql = await db();
  const [a] = await sql`select * from affiliates where id = ${id}`;
  if (!a) notFound();
  const base = await baseUrl();
  const [sales, bonuses, products, [k]] = await Promise.all([
    sql`select s.*, null as affiliate_name from sales s where affiliate_id = ${id} order by date desc, created_at desc limit 200`,
    sql`select * from bonuses where affiliate_id = ${id} order by date desc`,
    sql`select id, name, url from products where brand_id = ${a.brandId} and active and url <> '' order by name`,
    sql`select count(*)::int as total, count(*) filter (where created_at > now() - interval '30 days')::int as d30 from clicks where affiliate_id = ${id}`,
  ]);
  const link = `${base}/r/${a.code}`;
  const portal = `${base}/mi-link/${a.portalToken}`;
  const confirmed = sales.filter((s) => s.status === "CONFIRMADA");
  const earned = confirmed.reduce((t, s) => t + s.commission, 0) + bonuses.reduce((t, b) => t + b.amount, 0);
  const owed = confirmed.filter((s) => !s.paid).reduce((t, s) => t + s.commission, 0) + bonuses.filter((b) => !b.paid).reduce((t, b) => t + b.amount, 0);
  const conv = k.total ? ((confirmed.length / k.total) * 100).toFixed(1) : "0";

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar">
        <div><Link href="/afiliados" className="small muted">← Afiliados</Link><h1 style={{ marginTop: 6 }}>{a.name}</h1>
          <div className="row" style={{ marginTop: 6 }}><span className={"badge " + (a.status === "ACTIVO" ? "green" : "")}>{a.status === "ACTIVO" ? "Activo" : "Pausado"}</span><span className="badge">{a.commissionPct}% comisión</span></div></div>
        {a.whatsapp && <a className="btn wa" target="_blank" rel="noreferrer" href={waLink(a.whatsapp, msgAffiliate(a.name, link, portal, a.commissionPct, brand.name))}>Enviarle su link por WhatsApp</a>}
      </div>
      {ok === "1" && <div className="alert ok">Datos guardados.</div>}
      {ok === "bono" && <div className="alert ok">Bono registrado.</div>}

      <div className="grid g4">
        <div className="card stat"><div className="l">Clics</div><div className="v">{k.total}</div><div className="d muted">{k.d30} en 30 días</div></div>
        <div className="card stat"><div className="l">Ventas confirmadas</div><div className="v">{confirmed.length}</div><div className="d muted">conversión {conv}%</div></div>
        <div className="card stat"><div className="l">Ganado total</div><div className="v">{cop(earned)}</div></div>
        <div className="card stat"><div className="l">Por pagar</div><div className="v">{cop(owed)}</div></div>
      </div>

      <div className="side-layout">
        <div className="stack" style={{ gap: 16 }}>
          <div className="card stack">
            <h2>Links</h2>
            <label className="f">Link general<div className="row" style={{ flexWrap: "nowrap" }}><input readOnly value={link} className="mono" /><CopyButton text={link} /></div></label>
            {products.map((p) => {
              const l = `${link}?p=${p.id}`;
              return <label key={p.id} className="f">{p.name}<div className="row" style={{ flexWrap: "nowrap" }}><input readOnly value={l} className="mono" /><CopyButton text={l} /></div></label>;
            })}
            <label className="f">Panel privado del afiliado (sus ventas y ganancias)<div className="row" style={{ flexWrap: "nowrap" }}><input readOnly value={portal} className="mono" /><CopyButton text={portal} /></div></label>
            <p className="tiny muted">El link lleva al cliente a la tienda con <span className="mono">?ref={a.code}</span>. Si usas Shopify, crea también un código de descuento <b>{a.code.toUpperCase()}</b> para atribuir ventas automáticamente (ver Ajustes → Conexión de ventas).</p>
          </div>

          <div className="card stack">
            <div className="card-h"><h2>Ventas</h2></div>
            <form action={registerSale} className="fgrid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
              <input type="hidden" name="affiliateId" value={id} />
              <input type="hidden" name="back" value={`/afiliados/${id}`} />
              <label className="f">N.º pedido<input name="orderRef" placeholder="#1045" /></label>
              <label className="f">Valor (COP)<input name="amount" inputMode="numeric" required /></label>
              <label className="f">Fecha<input type="date" name="date" defaultValue={todayISO()} /></label>
              <label className="f">Estado<select name="status"><option value="PENDIENTE">Pendiente</option><option value="CONFIRMADA">Confirmada</option></select></label>
              <div style={{ alignSelf: "end" }}><Submit className="btn honey">+ Registrar venta</Submit></div>
            </form>
            <SalesTable sales={sales as any} back={`/afiliados/${id}`} hideAffiliate />
          </div>
        </div>

        <div className="stack" style={{ gap: 16 }}>
          <form action={updateAffiliate} className="card stack">
            <h2>Datos</h2>
            <input type="hidden" name="id" value={id} />
            <label className="f">Nombre<input name="name" defaultValue={a.name} /></label>
            <label className="f">WhatsApp<input name="whatsapp" defaultValue={a.whatsapp} /></label>
            <label className="f">Correo<input name="email" defaultValue={a.email} /></label>
            <label className="f">% comisión<input name="commissionPct" defaultValue={a.commissionPct} inputMode="decimal" /></label>
            <label className="f">Estado<select name="status" defaultValue={a.status}><option value="ACTIVO">Activo</option><option value="PAUSADO">Pausado (el link deja de contar)</option></select></label>
            <Submit className="btn">Guardar</Submit>
            <p className="tiny muted">Cambiar el % solo afecta las ventas que se confirmen después.</p>
          </form>

          <div className="card stack">
            <h2>Bonos</h2>
            <form action={addBonus} className="stack" style={{ gap: 8 }}>
              <input type="hidden" name="affiliateId" value={id} />
              <div className="row" style={{ flexWrap: "nowrap" }}><input name="amount" placeholder="Valor" inputMode="numeric" required /><input name="reason" placeholder="Motivo (ej: video del mes)" /></div>
              <Submit className="btn ghost sm">+ Agregar bono</Submit>
            </form>
            {bonuses.map((b) => (
              <div key={b.id} className="row between" style={{ flexWrap: "nowrap" }}>
                <div><b>{cop(b.amount)}</b> <span className="small muted">{b.reason} · {fmtDate(b.date)}</span></div>
                <div className="row" style={{ flexWrap: "nowrap", gap: 4 }}>
                  <form action={toggleBonusPaid}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="affiliateId" value={id} /><button className={"btn sm " + (b.paid ? "ghost" : "")}>{b.paid ? "Pagado ✓" : "Marcar pagado"}</button></form>
                  <form action={deleteBonus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="affiliateId" value={id} /><button className="btn danger sm">×</button></form>
                </div>
              </div>
            ))}
          </div>

          <form action={deleteAffiliate}>
            <input type="hidden" name="id" value={id} />
            <ConfirmSubmit message={`¿Eliminar a ${a.name}? Sus ventas quedan registradas sin afiliado.`}>Eliminar afiliado</ConfirmSubmit>
          </form>
        </div>
      </div>
    </div>
  );
}
