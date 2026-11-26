import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import JoinForm from "./form";

export const dynamic = "force-dynamic";

export default async function JoinPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sql = await db();
  const [b] = await sql`select name, slug, color, default_commission from brands where slug = ${slug}`;
  if (!b) notFound();
  return (
    <div style={{ minHeight: "100vh" }}>
      <div className="public-hero" style={{ background: `linear-gradient(160deg, #17191d 30%, ${b.color})` }}>
        <span className="badge amber">Programa de afiliados</span>
        <h1 style={{ fontSize: 30, marginTop: 12 }}>Gana dinero recomendando {b.name}</h1>
        <p style={{ opacity: 0.85, marginTop: 8 }}>Comparte tu link y gana el <b>{b.defaultCommission}%</b> de cada venta entregada.</p>
      </div>
      <div className="public-wrap stack" style={{ gap: 14 }}>
        <div className="card stack">
          <h2>Inscríbete en 1 minuto</h2>
          <JoinForm slug={b.slug} />
        </div>
        <div className="card stack small">
          <h3>¿Cómo funciona?</h3>
          <p>1. Te inscribes y recibes tu link personal.</p>
          <p>2. Lo compartes en tus historias, estados, grupos o videos.</p>
          <p>3. Cada venta que se entregue con tu link te suma comisión. Las canceladas o devueltas no cuentan.</p>
          <p>4. Ves tus ventas y ganancias en tu panel privado.</p>
        </div>
      </div>
    </div>
  );
}
