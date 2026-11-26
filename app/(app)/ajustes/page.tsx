import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { currentBrand, listBrands } from "@/lib/brand";
import { baseUrl } from "@/lib/url";
import { addProduct, createBrand, deleteBrand, deleteProduct, deleteUser, saveBrand, updateProduct } from "@/app/actions/settings";
import { ConfirmSubmit, CopyButton, Submit } from "@/components/Client";
import { AddUserForm, PasswordForm } from "./forms";
import { cop } from "@/lib/utils";

export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const me = await requireUser();
  const isAdmin = me.role === "ADMIN";
  const brand = await currentBrand();
  const brands = await listBrands();
  const sql = await db();
  const [products, users] = await Promise.all([
    sql`select * from products where brand_id = ${brand.id} order by active desc, name`,
    sql`select id, name, email, role from users order by created_at`,
  ]);
  const base = await baseUrl();
  const hook = `${base}/api/ventas?key=${brand.webhookKey}`;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="topbar"><div><h1>Ajustes</h1><p className="sub">Marca seleccionada: <span className="brand-dot" />{brand.name}</p></div></div>
      {sp.ok && <div className="alert ok">Guardado.</div>}
      {sp.error === "ultima" && <div className="alert bad">No puedes borrar la única marca.</div>}

      <div className="grid g2" style={{ alignItems: "start" }}>
        <form action={saveBrand} className="card stack">
          <h2>Marca: {brand.name}</h2>
          <input type="hidden" name="id" value={brand.id} />
          <div className="fgrid">
            <label className="f">Nombre<input name="name" defaultValue={brand.name} disabled={!isAdmin} /></label>
            <label className="f">Color<input type="color" name="color" defaultValue={brand.color} style={{ height: 40, padding: 4 }} disabled={!isAdmin} /></label>
            <label className="f full">Tienda (a donde llevan los links de afiliado)<input name="website" defaultValue={brand.website} placeholder="https://rayzenagro.com" disabled={!isAdmin} /></label>
            <label className="f">% comisión por defecto<input name="defaultCommission" defaultValue={brand.defaultCommission} inputMode="decimal" disabled={!isAdmin} /></label>
            <label className="f full">Voz de la marca (cómo habla en los guiones)<textarea name="voice" defaultValue={brand.voice} placeholder="Cercana, campesina, de tú, sin tecnicismos…" disabled={!isAdmin} /></label>
            <label className="f full">Reglas de la marca<textarea name="rules" defaultValue={brand.rules} placeholder="Siempre mostrar el empaque. No prometer resultados en días exactos…" disabled={!isAdmin} /></label>
            <label className="f full">Palabras prohibidas (separadas por coma)<input name="bannedWords" defaultValue={brand.bannedWords} placeholder="cura, milagro, garantizado" disabled={!isAdmin} /></label>
          </div>
          {isAdmin && <Submit className="btn honey">Guardar marca</Submit>}
        </form>

        <div className="stack" style={{ gap: 16 }}>
          <div className="card stack">
            <h2>Productos de {brand.name}</h2>
            <form action={addProduct} className="fgrid">
              <label className="f">Nombre<input name="name" required /></label>
              <label className="f">Precio<input name="price" inputMode="numeric" /></label>
              <label className="f full">Link de la página de venta<input name="url" placeholder="https://…" /></label>
              <label className="f full">Beneficios (uno por línea, se usan en los guiones)<textarea name="benefits" style={{ minHeight: 60 }} /></label>
              <div className="full"><Submit className="btn">+ Agregar producto</Submit></div>
            </form>
            {products.map((p) => (
              <details key={p.id} style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                <summary className="row between"><span>{p.name} {!p.active && <span className="badge">Inactivo</span>}</span><span className="small muted">{p.price ? cop(p.price) : ""}</span></summary>
                <form action={updateProduct} className="fgrid" style={{ marginTop: 10 }}>
                  <input type="hidden" name="id" value={p.id} />
                  <label className="f">Nombre<input name="name" defaultValue={p.name} /></label>
                  <label className="f">Precio<input name="price" defaultValue={p.price || ""} /></label>
                  <label className="f full">Link<input name="url" defaultValue={p.url} /></label>
                  <label className="f full">Beneficios<textarea name="benefits" defaultValue={p.benefits} style={{ minHeight: 60 }} /></label>
                  <label className="check"><input type="checkbox" name="active" defaultChecked={p.active} /> Activo</label>
                  <div className="row"><Submit className="btn sm">Guardar</Submit></div>
                </form>
                <form action={deleteProduct} style={{ marginTop: 6 }}><input type="hidden" name="id" value={p.id} /><ConfirmSubmit message={`¿Eliminar ${p.name}?`}>Eliminar</ConfirmSubmit></form>
              </details>
            ))}
          </div>

          {isAdmin && (
            <div className="card stack">
              <h2>Marcas</h2>
              {brands.map((b) => (
                <div key={b.id} className="row between"><span><span className="brand-dot" style={{ background: b.color }} />{b.name} <span className="tiny muted">/unete/{b.slug}</span></span>
                  {brands.length > 1 && <form action={deleteBrand}><input type="hidden" name="id" value={b.id} /><ConfirmSubmit message={`¿Eliminar ${b.name} con TODAS sus creadoras, guiones y afiliados?`}>×</ConfirmSubmit></form>}
                </div>
              ))}
              <form action={createBrand} className="row" style={{ flexWrap: "nowrap" }}><input name="name" placeholder="Nueva marca" required /><input type="color" name="color" defaultValue="#2563eb" style={{ width: 50, height: 40, padding: 4 }} /><Submit className="btn sm">Crear</Submit></form>
            </div>
          )}
        </div>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card stack">
          <h2>Conexión de ventas (automática)</h2>
          <p className="small muted">Cuando quieras que las ventas entren solas, usa esta dirección. Es secreta: solo para Shopify o tu sistema.</p>
          <div className="row" style={{ flexWrap: "nowrap" }}><input readOnly value={hook} className="mono" /><CopyButton text={hook} /></div>
          <details className="small">
            <summary>Cómo conectarlo con Shopify</summary>
            <ol style={{ paddingLeft: 18, marginTop: 8 }}>
              <li>En Shopify: Configuración → Notificaciones → Webhooks → Crear webhook.</li>
              <li>Evento: <b>Creación de pedido</b>, formato JSON, URL: la de arriba.</li>
              <li>Crea para cada afiliado un código de descuento igual a su código (ej. <span className="mono">MARIA</span>). El pedido se le atribuye solo.</li>
              <li>Las ventas entran como <b>Pendientes</b>; confírmalas cuando se entreguen.</li>
            </ol>
          </details>
        </div>
        <div className="card stack">
          <h2>Mi cuenta</h2>
          <p className="small muted">{me.name} · {me.role === "ADMIN" ? "Administrador" : "Equipo"}</p>
          <PasswordForm />
        </div>
      </div>

      {isAdmin && (
        <div className="card stack">
          <h2>Equipo</h2>
          <div className="table-wrap"><table><tbody>{users.map((u) => (
            <tr key={u.id}><td className="bold">{u.name}</td><td>{u.email}</td><td>{u.role === "ADMIN" ? "Administrador" : "Equipo"}</td>
              <td style={{ textAlign: "right" }}>{u.id !== me.uid && <form action={deleteUser}><input type="hidden" name="id" value={u.id} /><ConfirmSubmit message={`¿Quitar el acceso de ${u.name}?`}>Quitar</ConfirmSubmit></form>}</td></tr>
          ))}</tbody></table></div>
          <AddUserForm />
        </div>
      )}
    </div>
  );
}
