"use client";
import { useActionState } from "react";
import { addUser, changePassword } from "@/app/actions/settings";
import { Submit } from "@/components/Client";

export function AddUserForm() {
  const [state, action] = useActionState(addUser, undefined);
  return (
    <form action={action} className="fgrid">
      {state?.error && <div className="alert bad full">{state.error}</div>}
      {state?.ok && <div className="alert ok full">{state.ok}</div>}
      <label className="f">Nombre<input name="name" required /></label>
      <label className="f">Correo<input name="email" type="email" required /></label>
      <label className="f">Contraseña inicial<input name="password" required minLength={6} /></label>
      <label className="f">Rol<select name="role"><option value="EQUIPO">Equipo</option><option value="ADMIN">Administrador</option></select></label>
      <div className="full"><Submit className="btn">Agregar persona</Submit></div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="stack">
      {state?.error && <div className="alert bad">{state.error}</div>}
      {state?.ok && <div className="alert ok">{state.ok}</div>}
      <label className="f">Contraseña actual<input name="current" type="password" required /></label>
      <label className="f">Nueva contraseña<input name="password" type="password" required minLength={6} /></label>
      <Submit className="btn ghost">Cambiar contraseña</Submit>
    </form>
  );
}
