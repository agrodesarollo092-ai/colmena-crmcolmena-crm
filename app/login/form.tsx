"use client";
import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";
import { Submit } from "@/components/Client";

export default function LoginForm() {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="stack">
      {state?.error && <div className="alert bad">{state.error}</div>}
      <label className="f">Correo<input name="email" type="email" required autoComplete="email" /></label>
      <label className="f">Contraseña<input name="password" type="password" required autoComplete="current-password" /></label>
      <Submit className="btn honey full" pendingText="Entrando…">Entrar</Submit>
    </form>
  );
}
