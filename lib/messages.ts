import { fmtDate } from "./utils";

export function msgReminder(name: string, due: string | null, product: string | null, brand: string) {
  return `Hola ${name.split(" ")[0]} 👋 Te recuerdo que la entrega del video${product ? " de " + product : ""} para ${brand} es el ${fmtDate(due)}. ¿Cómo vas? Si necesitas algo me escribes.`;
}
export function msgLate(name: string, due: string | null, brand: string) {
  return `Hola ${name.split(" ")[0]}, el video para ${brand} estaba para el ${fmtDate(due)} y aún no lo tenemos. ¿Me confirmas para cuándo lo puedes enviar? 🙏`;
}
export function msgWelcome(name: string, brand: string) {
  return `Hola ${name.split(" ")[0]} 👋 Te escribo de ${brand}. Nos encantó tu contenido y queremos trabajar contigo creando videos para nuestros productos. ¿Te cuento cómo funciona?`;
}
export function msgProductSent(name: string, product: string | null, tracking: string) {
  return `Hola ${name.split(" ")[0]}, ya te enviamos ${product || "el producto"} 📦${tracking ? " Guía: " + tracking : ""}. Avísame cuando te llegue y te comparto el guion.`;
}
export function msgScript(name: string, s: { title: string; hook: string; body: string; cta: string }, due: string | null) {
  return `Hola ${name.split(" ")[0]} 🎬 Este es el guion aprobado: *${s.title}*

*Gancho (primeros 3 segundos):*
${s.hook}

*Desarrollo:*
${s.body}

*Cierre:*
${s.cta}
${due ? `\nEntrega: ${fmtDate(due)}.` : ""}
Video vertical 9:16, buena luz y audio claro. ¡Gracias!`;
}
export function msgAffiliate(name: string, link: string, portal: string, pct: number, brand: string) {
  return `Hola ${name.split(" ")[0]} 🙌 Bienvenida al programa de afiliados de ${brand}.
Tu link para compartir: ${link}
Ganas el ${pct}% de cada venta confirmada.
Mira tus ventas y comisiones aquí: ${portal}`;
}
