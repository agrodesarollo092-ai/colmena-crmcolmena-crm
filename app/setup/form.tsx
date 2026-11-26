"use client";
import { useActionState } from "react";
import { setupAction } from "@/app/actions/auth";
import { Submit } from "@/components/Client";

export default function SetupForm() {
  const [state, action] = useActionState(setupAction, undefined);
  return (
    <form action={action} className="stack">
      {state?.error && <div className="alert bad">{state.error}</div>}
      <label className="f">Tu nombre<input name="name" required /></label>
      <label className="f">Correo<input name="email" type="email" required /></label>
      <label className="f">Contraseña (mínimo 6)<input name="password" type="password" required minLength={6} /></label>
      <label className="f">Marcas (separadas por coma)<input name="brands" defaultValue="RAYZEN, Justo y Bueno" /></label>
      <Submit className="btn honey full" pendingText="Creando…">Crear y entrar</Submit>
    </form>
  );
}
