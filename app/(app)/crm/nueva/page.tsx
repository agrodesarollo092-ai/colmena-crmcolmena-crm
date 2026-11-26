import Link from "next/link";
import { db } from "@/lib/db";
import { currentBrand } from "@/lib/brand";
import { createCreator } from "@/app/actions/crm";
import CreatorForm from "@/components/CreatorForm";

export default async function NewCreator() {
  const brand = await currentBrand();
  const sql = await db();
  const products = await sql`select id, name from products where brand_id = ${brand.id} and active order by name`;
  return (
    <div className="stack" style={{ maxWidth: 860, gap: 16 }}>
      <div className="topbar">
        <div><Link href="/crm" className="small muted">← Creadoras</Link><h1 style={{ marginTop: 6 }}>Nueva creadora · {brand.name}</h1></div>
      </div>
      {products.length === 0 && <div className="alert info">Tip: agrega los productos de {brand.name} en <Link href="/ajustes" className="bold">Ajustes</Link> para poder asignarlos.</div>}
      <CreatorForm action={createCreator} products={products as any} submitLabel="Guardar creadora" />
    </div>
  );
}
