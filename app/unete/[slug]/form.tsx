"use client";
import { useActionState } from "react";
import { joinAffiliate } from "@/app/actions/affiliates";
import { Submit } from "@/components/Client";

export default function JoinForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(joinAffiliate, undefined);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="slug" value={slug} />
      {state?.error && <div className="alert bad">{state.error}</div>}
      <label className="f">Nombre completo<input name="name" required /></label>
      <label className="f">WhatsApp<input name="whatsapp" inputMode="tel" placeholder="300 123 4567" required /></label>
      <label className="f">Correo (opcional)<input name="email" type="email" /></label>
      <label className="check"><input type="checkbox" name="terms" required /> Acepto que la comisión se paga solo por ventas entregadas y que mis datos se usan para contactarme sobre el programa.</label>
      <Submit className="btn honey full" pendingText="Creando tu link…">Quiero mi link</Submit>
    </form>
  );
}
