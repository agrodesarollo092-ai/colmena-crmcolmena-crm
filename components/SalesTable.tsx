import Link from "next/link";
import { deleteSale, setSaleStatus, toggleSalePaid } from "@/app/actions/affiliates";
import { cop, fmtDate } from "@/lib/utils";

type Sale = { id: string; orderRef: string; amount: number; status: string; commission: number; paid: boolean; date: string; affiliateId: string | null; affiliateName: string | null; creatorName?: string | null; notes: string };

const label: Record<string, [string, string]> = { PENDIENTE: ["Pendiente", "amber"], CONFIRMADA: ["Confirmada", "green"], CANCELADA: ["Cancelada", "red"] };

export default function SalesTable({ sales, back, hideAffiliate }: { sales: Sale[]; back: string; hideAffiliate?: boolean }) {
  if (!sales.length) return <div className="empty">Sin ventas registradas.</div>;
  const H = ({ id, children }: { id: string; children: React.ReactNode }) => (<><input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={back} />{children}</>);
  return (
    <div className="table-wrap"><table>
      <thead><tr><th>Fecha</th><th>Pedido</th>{!hideAffiliate && <th>Afiliado / creadora</th>}<th>Valor</th><th>Estado</th><th>Comisión</th><th></th></tr></thead>
      <tbody>{sales.map((s) => (
        <tr key={s.id}>
          <td>{fmtDate(s.date)}</td>
          <td className="mono">{s.orderRef || "—"}</td>
          {!hideAffiliate && <td>{s.affiliateId ? <Link className="bold" href={`/afiliados/${s.affiliateId}`}>{s.affiliateName}</Link> : <span className="muted">—</span>}{s.creatorName && <div className="tiny muted">Video de {s.creatorName}</div>}</td>}
          <td>{cop(s.amount)}</td>
          <td><span className={"badge " + label[s.status]?.[1]}>{label[s.status]?.[0] ?? s.status}</span></td>
          <td>{s.status === "CONFIRMADA" ? <>{cop(s.commission)} {s.affiliateId && <form action={toggleSalePaid} style={{ display: "inline" }}><H id={s.id}><button className={"btn sm " + (s.paid ? "ghost" : "")} style={{ marginLeft: 4 }}>{s.paid ? "Pagada ✓" : "Pagar"}</button></H></form>}</> : <span className="muted">—</span>}</td>
          <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
            {s.status !== "CONFIRMADA" && <form action={setSaleStatus} style={{ display: "inline" }}><H id={s.id}><input type="hidden" name="status" value="CONFIRMADA" /><button className="btn sm">Confirmar</button></H></form>}{" "}
            {s.status !== "CANCELADA" && <form action={setSaleStatus} style={{ display: "inline" }}><H id={s.id}><input type="hidden" name="status" value="CANCELADA" /><button className="btn ghost sm">Cancelar</button></H></form>}{" "}
            <form action={deleteSale} style={{ display: "inline" }}><H id={s.id}><button className="btn danger sm" title="Borrar">×</button></H></form>
          </td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}
