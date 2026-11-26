# Colmena · CRM de creadoras

CRM multimarca (RAYZEN + Justo y Bueno) para trabajar con creadoras de contenido UGC y afiliados.

- **Creadoras**: tablero por etapas (arrastrar y soltar), ficha con contrato, producto enviado, guía, entrega y video; alertas de retraso; mensajes de WhatsApp listos con un clic; historial.
- **Plan del mes**: meta de ventas → videos necesarios → reparto por semana y por creadora → guiones creados automáticamente.
- **Guiones**: escritos con la voz de la marca, revisados contra palabras prohibidas y frases de riesgo para Meta; flujo borrador → revisión → aprobado → enviado → grabado → publicado.
- **Afiliados**: página pública de inscripción, link propio con conteo de clics, ventas (pendiente / confirmada / cancelada), comisión solo sobre confirmadas, bonos, ranking mensual, panel privado para cada afiliado y exportación a Excel (CSV).
- **Conexión de ventas**: `POST /api/ventas?key=...` acepta ventas simples o el webhook de pedidos de Shopify (atribuye por código de descuento o `?ref=`).

## Subir a Vercel

1. En [vercel.com/new](https://vercel.com/new) importa este repositorio y dale **Deploy** (sin cambiar nada).
2. En el proyecto: **Storage → Create Database → Neon (Postgres)** → conéctala al proyecto (todas las ramas).
3. **Deployments → ⋯ → Redeploy**.
4. Abre la URL: la primera vez te pide crear la cuenta principal. Las tablas se crean solas.

Variables opcionales (Settings → Environment Variables):

| Variable | Para qué |
|---|---|
| `AUTH_SECRET` | Clave para las sesiones (recomendado: cualquier texto largo). |
| `ANTHROPIC_API_KEY` | Activa "Escribir con IA" en los guiones. |
| `APP_URL` | Dominio fijo para los links de afiliado (ej. `https://colmena.tudominio.com`). |

## Local

```bash
npm install
echo 'DATABASE_URL="postgresql://usuario:clave@localhost:5432/colmena"' > .env.local
npm run dev
```
