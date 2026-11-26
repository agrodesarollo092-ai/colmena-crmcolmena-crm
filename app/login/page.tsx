import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import LoginForm from "./form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const sql = await db();
  const [{ count }] = await sql`select count(*)::int as count from users`;
  if (count === 0) redirect("/setup");
  return (
    <div className="auth">
      <div className="card stack" style={{ gap: 18 }}>
        <div className="logo" style={{ padding: 0 }}>
          <span className="logo-mark">
            <svg width="18" height="18" viewBox="0 0 64 64"><path d="M32 14l15 8.5v17L32 48l-15-8.5v-17z" fill="none" stroke="#17191d" strokeWidth="6" strokeLinejoin="round" /></svg>
          </span>
          Colmena
        </div>
        <div>
          <h1>Entrar al equipo</h1>
          <p className="muted">CRM de creadoras, guiones y afiliados.</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
