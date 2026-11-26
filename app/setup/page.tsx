import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import SetupForm from "./form";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const sql = await db();
  const [{ count }] = await sql`select count(*)::int as count from users`;
  if (count > 0) redirect("/login");
  return (
    <div className="auth">
      <div className="card stack" style={{ gap: 18, maxWidth: 460 }}>
        <div>
          <span className="badge amber">Primera vez</span>
          <h1 style={{ marginTop: 10 }}>Crea la cuenta principal</h1>
          <p className="muted">Esta cuenta será administradora. Después podrás invitar al resto del equipo.</p>
        </div>
        <SetupForm />
      </div>
    </div>
  );
}
