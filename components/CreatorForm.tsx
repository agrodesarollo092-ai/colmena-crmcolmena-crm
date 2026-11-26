import { STAGES } from "@/lib/utils";
import { Submit } from "./Client";

type Product = { id: string; name: string };
export default function CreatorForm({ action, products, c, submitLabel }: { action: (fd: FormData) => Promise<void>; products: Product[]; c?: Record<string, any>; submitLabel: string }) {
  const v = (k: string) => (c?.[k] ?? "") as string;
  return (
    <form action={action} className="stack" style={{ gap: 16 }}>
      {c?.id && <input type="hidden" name="id" value={c.id} />}
      <div className="card stack">
        <h2>Datos de la creadora</h2>
        <div className="fgrid">
          <label className="f full">Nombre completo *<input name="name" defaultValue={v("name")} required /></label>
          <label className="f">WhatsApp<input name="whatsapp" defaultValue={v("whatsapp")} placeholder="300 123 4567" inputMode="tel" /></label>
          <label className="f">Ciudad<input name="city" defaultValue={v("city")} /></label>
          <label className="f">Instagram<input name="instagram" defaultValue={v("instagram")} placeholder="@usuario" /></label>
          <label className="f">TikTok<input name="tiktok" defaultValue={v("tiktok")} placeholder="@usuario" /></label>
          <label className="f">Tarifa por video (COP)<input name="rate" defaultValue={c?.rate || ""} inputMode="numeric" placeholder="80000" /></label>
          <label className="f">Videos al mes<input name="videosPerMonth" defaultValue={c?.videosPerMonth ?? 4} inputMode="numeric" /></label>
          <label className="f full">Etapa
            <select name="stage" defaultValue={v("stage") || "PROSPECTO"}>
              {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="card stack">
        <h2>Contrato y producto</h2>
        <div className="fgrid">
          <label className="check full"><input type="checkbox" name="contractSigned" defaultChecked={!!c?.contractSigned} /> Contrato firmado</label>
          <label className="f full">Link del contrato (Drive, PDF…)<input name="contractUrl" defaultValue={v("contractUrl")} placeholder="https://" /></label>
          <label className="f">Producto asignado
            <select name="productId" defaultValue={v("productId")}>
              <option value="">— Sin producto —</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="f">Fecha de envío del producto<input type="date" name="productSentAt" defaultValue={v("productSentAt")} /></label>
          <label className="f">Número de guía<input name="trackingNumber" defaultValue={v("trackingNumber")} /></label>
        </div>
      </div>

      <div className="card stack">
        <h2>Entrega del video</h2>
        <div className="fgrid">
          <label className="f">Fecha límite de entrega<input type="date" name="dueDate" defaultValue={v("dueDate")} /></label>
          <label className="f">Fecha en que entregó<input type="date" name="deliveredAt" defaultValue={v("deliveredAt")} /></label>
          <label className="f full">Link del video entregado<input name="videoUrl" defaultValue={v("videoUrl")} placeholder="https://drive.google.com/…" /></label>
          <label className="f full">Notas<textarea name="notes" defaultValue={v("notes")} /></label>
        </div>
      </div>
      <div className="row"><Submit className="btn honey">{submitLabel}</Submit></div>
    </form>
  );
}
