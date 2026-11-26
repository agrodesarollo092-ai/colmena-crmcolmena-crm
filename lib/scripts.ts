// Generación de guiones por plantilla + revisión contra reglas de marca y políticas de Meta.

type Ctx = {
  brandName: string;
  voice: string;
  productName: string;
  benefits: string;
  price?: number;
  angle: string;
  creatorName?: string;
};

const pick = <T,>(arr: T[], seed: number) => arr[Math.abs(seed) % arr.length];

function benefitList(b: string) {
  return b
    .split(/\n|,|;/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function templateScript(ctx: Ctx, seed = Date.now()) {
  const bs = benefitList(ctx.benefits);
  const lc = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
  const b1 = lc(bs[0] || "funciona de verdad");
  const b2 = lc(bs[1] || "es fácil de usar");
  const b3 = lc(bs[2] || "llega a tu casa y pagas al recibir");
  const p = ctx.productName;

  const hooks: Record<string, string[]> = {
    "Dolor / problema": [
      `¿Cansada de que nada te funcione? Mira esto.`,
      `Si te pasa esto todos los días, este video es para ti.`,
      `Yo también estaba harta de lo mismo, hasta que probé ${p}.`,
    ],
    "Beneficio directo": [
      `Esto es lo que ${p} hizo en mi rutina en pocos días.`,
      `Te muestro por qué todo el mundo está pidiendo ${p}.`,
      `Tres razones por las que no vuelvo a estar sin ${p}.`,
    ],
    Testimonio: [
      `No pensaba hacer este video, pero tengo que contarles.`,
      `Llevo un tiempo usando ${p} y esta es mi opinión honesta.`,
      `Me lo recomendaron y no lo creía… hasta que lo probé.`,
    ],
    "Antes de conocerlo": [
      `Antes de conocer ${p} mi día era así…`,
      `Así era mi rutina antes y así es ahora.`,
    ],
    Comparación: [
      `Probé varias opciones y esta fue la que me convenció.`,
      `Lo barato sale caro: por eso me quedé con ${p}.`,
    ],
    "Oferta / urgencia": [
      `Corre, que ${p} está con envío gratis y pagas al recibir.`,
      `Último aviso: la promo de ${p} se acaba pronto.`,
    ],
    Demostración: [
      `Mira cómo funciona ${p} en tiempo real.`,
      `Te enseño a usar ${p} en menos de 30 segundos.`,
    ],
  };

  const hook = pick(hooks[ctx.angle] || hooks["Beneficio directo"], seed);
  const body = [
    `(Muestra el producto en la mano, buena luz, mirando a cámara)`,
    `Este es ${p} de ${ctx.brandName}.`,
    `Lo que más me gusta: ${b1}.`,
    `Además ${b2}.`,
    `(Muestra el uso real, plano cercano)`,
    `Y lo mejor: ${b3}.`,
  ].join("\n");
  const ctas = [
    `Toca el botón y pídelo hoy, pagas cuando te llegue.`,
    `Dale clic al enlace y haz tu pedido, el envío es gratis.`,
    `Pídelo ya desde el botón de abajo antes de que se agote.`,
  ];
  const cta = pick(ctas, seed + 1);
  return { hook, body, cta };
}

// Palabras/expresiones que suelen generar rechazos en Meta Ads (salud, promesas absolutas, atributos personales).
const META_RISK: { re: RegExp; why: string }[] = [
  { re: /\bcura(r|s|n)?\b|\bsana(r)?\b|\belimina(r)? (la|el)?\s?(enfermedad|diabetes|c[aá]ncer)/i, why: "Promesa de curar: Meta rechaza afirmaciones médicas." },
  { re: /\bgarantizad[oa]s?\b|100\s?%|\bsiempre funciona\b|\bsin falla\b/i, why: "Promesa absoluta (garantizado / 100%)." },
  { re: /\bmilagro(so|sa)?\b|\bm[aá]gic[oa]\b/i, why: "Lenguaje milagroso o mágico." },
  { re: /\bbaja(r)? de peso\b|\badelgaza(r)?\b|\bkilos? en\b|\bquema grasa\b/i, why: "Pérdida de peso: política restringida de Meta." },
  { re: /\bantes y despu[eé]s\b/i, why: "Antes y después: suele rechazarse en salud y belleza." },
  { re: /\b(tienes|sufres( de)?|eres)\s+(diabetes|diab[eé]tic[oa]|obes[oa]|gord[oa]|depresi[oó]n|hipertens|calv[oa])/i, why: "Atributo personal (\"¿tienes…?\", \"¿eres…?\"): Meta no permite señalar condiciones del usuario." },
  { re: /\bgratis para siempre\b|\bgana dinero f[aá]cil\b/i, why: "Promesa engañosa." },
  { re: /\bsin efectos? secundarios?\b/i, why: "Afirmación de salud no comprobable." },
];

export type Issue = { level: "alerta" | "prohibido"; text: string };

export function reviewScript(text: string, bannedWords: string, rules: string): Issue[] {
  const issues: Issue[] = [];
  for (const r of META_RISK) {
    const m = text.match(r.re);
    if (m) issues.push({ level: "alerta", text: `“${m[0]}” — ${r.why}` });
  }
  const banned = bannedWords
    .split(/\n|,/)
    .map((w) => w.trim())
    .filter(Boolean);
  for (const w of banned) {
    const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re.test(text)) issues.push({ level: "prohibido", text: `“${w}” está en las palabras prohibidas de la marca.` });
  }
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words > 160) issues.push({ level: "alerta", text: `Guion largo (${words} palabras). Para un video de 30–45 s lo ideal es menos de 120.` });
  if (!/pide|compra|toca|clic|enlace|bot[oó]n|escr[ií]be|link/i.test(text))
    issues.push({ level: "alerta", text: "No tiene llamado a la acción claro (pide, toca el botón, enlace…)." });
  void rules;
  return issues;
}

export async function aiScript(ctx: Ctx & { rules: string; bannedWords: string }) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const prompt = `Eres guionista de videos UGC verticales (30-45 segundos) para anuncios de Meta en Colombia.
Marca: ${ctx.brandName}
Voz de la marca: ${ctx.voice || "cercana, sencilla, colombiana"}
Reglas de la marca: ${ctx.rules || "ninguna"}
Palabras prohibidas: ${ctx.bannedWords || "ninguna"}
Producto: ${ctx.productName}
Beneficios: ${ctx.benefits || "no especificados"}
Ángulo: ${ctx.angle}
${ctx.creatorName ? `Creadora: ${ctx.creatorName}` : ""}

Cumple las políticas de Meta: nada de curar, garantizado, 100%, milagro, antes y después, ni preguntar por condiciones personales ("¿tienes...?").
Responde SOLO un JSON con las llaves "hook" (1 frase), "body" (4-7 líneas con indicaciones de toma entre paréntesis) y "cta" (1 frase).`;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: 800,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const text: string = data?.content?.[0]?.text ?? "";
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    return { hook: String(j.hook || ""), body: String(j.body || ""), cta: String(j.cta || "") };
  } catch {
    return null;
  }
}
