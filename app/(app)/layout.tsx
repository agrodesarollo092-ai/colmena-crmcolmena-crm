import { requireUser } from "@/lib/auth";
import { currentBrand, listBrands } from "@/lib/brand";
import { logoutAction, switchBrand } from "@/app/actions/auth";
import { AutoSubmitSelect, BackInput, NavLinks } from "@/components/Client";
import { ICalendar, IHome, ILink, ILogout, IScript, ISettings, IUsers } from "@/components/Icons";

export const dynamic = "force-dynamic";

const items = [
  { href: "/panel", label: "Panel", icon: <IHome /> },
  { href: "/crm", label: "Creadoras", icon: <IUsers /> },
  { href: "/plan", label: "Plan del mes", icon: <ICalendar /> },
  { href: "/guiones", label: "Guiones", icon: <IScript /> },
  { href: "/afiliados", label: "Afiliados", icon: <ILink /> },
  { href: "/ajustes", label: "Ajustes", icon: <ISettings /> },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const brands = await listBrands();
  const brand = brands.length ? await currentBrand() : null;

  const switcher = (cls?: string) => (
    <form action={switchBrand}>
      <BackInput />
      <AutoSubmitSelect name="brandId" defaultValue={brand?.id} className={cls}>
        {brands.map((b) => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </AutoSubmitSelect>
    </form>
  );

  return (
    <div className="shell" style={{ ["--brand" as string]: brand?.color ?? "#f5a524" }}>
      <aside className="side">
        <div className="logo">
          <span className="logo-mark">
            <svg width="18" height="18" viewBox="0 0 64 64"><path d="M32 14l15 8.5v17L32 48l-15-8.5v-17z" fill="none" stroke="#17191d" strokeWidth="6" strokeLinejoin="round" /></svg>
          </span>
          Colmena
        </div>
        <div>
          <div className="label">Marca</div>
          {switcher()}
        </div>
        <NavLinks items={items} className="nav" />
        <div className="side-foot">
          <div>
            <div style={{ color: "#fff", fontWeight: 600 }}>{user.name}</div>
            <div>{user.role === "ADMIN" ? "Administrador" : "Equipo"}</div>
          </div>
          <form action={logoutAction}>
            <button className="btn ghost sm" style={{ background: "#22252b", color: "#ddd", borderColor: "#30343b" }}>
              <ILogout size={14} /> Salir
            </button>
          </form>
        </div>
      </aside>
      <main className="main">
        <div className="mobile-top">
          <div className="logo" style={{ padding: 0, fontSize: 16 }}>
            <span className="logo-mark" style={{ width: 26, height: 26 }}>
              <svg width="15" height="15" viewBox="0 0 64 64"><path d="M32 14l15 8.5v17L32 48l-15-8.5v-17z" fill="none" stroke="#17191d" strokeWidth="6" strokeLinejoin="round" /></svg>
            </span>
            Colmena
          </div>
          <div className="row" style={{ flexWrap: "nowrap", gap: 6 }}>
            {switcher()}
            <a href="/ajustes" className="gear" aria-label="Ajustes"><ISettings size={17} /></a>
          </div>
        </div>
        {children}
      </main>
      <NavLinks items={items.slice(0, 5)} className="mobile-bar" />
    </div>
  );
}
