export const STAGES = [
  { key: "PROSPECTO", label: "Prospecto", color: "#94a3b8" },
  { key: "CONTACTADA", label: "Contactada", color: "#60a5fa" },
  { key: "CONTRATO", label: "Contrato firmado", color: "#a78bfa" },
  { key: "PRODUCTO_ENVIADO", label: "Producto enviado", color: "#f472b6" },
  { key: "GUION_ENVIADO", label: "Guion enviado", color: "#fb923c" },
  { key: "GRABANDO", label: "Grabando", color: "#facc15" },
  { key: "ENTREGADO", label: "Video entregado", color: "#34d399" },
  { key: "PUBLICADO", label: "Publicado / en pauta", color: "#10b981" },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];
export const ACTIVE_STAGES: string[] = ["CONTRATO", "PRODUCTO_ENVIADO", "GUION_ENVIADO", "GRABANDO"];

export function stageLabel(key: string) {
  return STAGES.find((s) => s.key === key)?.label ?? key;
}
export function stageColor(key: string) {
  return STAGES.find((s) => s.key === key)?.color ?? "#94a3b8";
}

export const SCRIPT_STATUS = [
  { key: "BORRADOR", label: "Borrador", color: "#94a3b8" },
  { key: "EN_REVISION", label: "En revisión", color: "#fb923c" },
  { key: "APROBADO", label: "Aprobado", color: "#34d399" },
  { key: "RECHAZADO", label: "Para corregir", color: "#f87171" },
  { key: "ENVIADO", label: "Enviado a creadora", color: "#60a5fa" },
  { key: "GRABADO", label: "Grabado", color: "#a78bfa" },
  { key: "PUBLICADO", label: "Publicado", color: "#10b981" },
] as const;

export function scriptStatusLabel(k: string) {
  return SCRIPT_STATUS.find((s) => s.key === k)?.label ?? k;
}
export function scriptStatusColor(k: string) {
  return SCRIPT_STATUS.find((s) => s.key === k)?.color ?? "#94a3b8";
}

export const ANGLES = ["Dolor / problema", "Beneficio directo", "Testimonio", "Antes de conocerlo", "Comparación", "Oferta / urgencia", "Demostración"];

export function cop(n: number | null | undefined) {
  return "$" + Math.round(Number(n || 0)).toLocaleString("es-CO");
}

export function onlyDigits(s: string) {
  return (s || "").replace(/\D/g, "");
}

/** Normaliza un WhatsApp colombiano: 3001234567 -> 573001234567 */
export function waNumber(s: string) {
  const d = onlyDigits(s);
  if (d.length === 10 && d.startsWith("3")) return "57" + d;
  return d;
}

export function waLink(phone: string, text: string) {
  const n = waNumber(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function todayISO() {
  return toISODate(new Date());
}

/** Fecha local de Colombia en formato YYYY-MM-DD */
export function toISODate(d: Date | string | null | undefined) {
  if (!d) return "";
  if (typeof d === "string") return d.slice(0, 10);
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" });
  return f.format(d);
}

export function currentMonth() {
  return todayISO().slice(0, 7);
}

export function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  const iso = typeof d === "string" ? d.slice(0, 10) : toISODate(d);
  const [y, m, day] = iso.split("-").map(Number);
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${day} ${months[m - 1]} ${y}`;
}

export function monthLabel(m: string) {
  const [y, mm] = m.split("-").map(Number);
  const names = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  return `${names[mm - 1]} ${y}`;
}

export function shiftMonth(m: string, delta: number) {
  const [y, mm] = m.split("-").map(Number);
  const d = new Date(Date.UTC(y, mm - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Semanas del mes (lunes a domingo) recortadas al mes */
export function weeksOfMonth(m: string) {
  const [y, mm] = m.split("-").map(Number);
  const first = new Date(Date.UTC(y, mm - 1, 1));
  const last = new Date(Date.UTC(y, mm, 0));
  const weeks: { n: number; start: string; end: string }[] = [];
  let cur = new Date(first);
  let n = 1;
  while (cur <= last) {
    const dow = (cur.getUTCDay() + 6) % 7; // 0 = lunes
    const end = new Date(cur);
    end.setUTCDate(end.getUTCDate() + (6 - dow));
    const realEnd = end > last ? last : end;
    weeks.push({ n, start: cur.toISOString().slice(0, 10), end: realEnd.toISOString().slice(0, 10) });
    cur = new Date(realEnd);
    cur.setUTCDate(cur.getUTCDate() + 1);
    n++;
  }
  return weeks;
}

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function str(fd: FormData, k: string) {
  return String(fd.get(k) ?? "").trim();
}
export function int(fd: FormData, k: string) {
  const v = onlyDigits(String(fd.get(k) ?? ""));
  return v ? parseInt(v, 10) : 0;
}
export function num(fd: FormData, k: string) {
  const v = parseFloat(String(fd.get(k) ?? "").replace(",", "."));
  return isFinite(v) ? v : 0;
}
export function dateOrNull(fd: FormData, k: string) {
  const v = str(fd, k);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}
