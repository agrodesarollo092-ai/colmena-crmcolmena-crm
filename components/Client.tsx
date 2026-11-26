"use client";
import { useFormStatus } from "react-dom";
import { useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

export function Submit({ children, className = "btn", pendingText = "Guardando…" }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} type="submit">
      {pending ? pendingText : children}
    </button>
  );
}

export function ConfirmSubmit({ children, message, className = "btn danger sm" }: { children: React.ReactNode; message: string; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

export function CopyButton({ text, label = "Copiar", className = "btn ghost sm" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const t = document.createElement("textarea");
          t.value = text;
          document.body.appendChild(t);
          t.select();
          document.execCommand("copy");
          t.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }}
    >
      {done ? "¡Copiado!" : label}
    </button>
  );
}

export function WaButton({ href, label, onSend, className = "btn wa sm" }: { href: string; label: string; onSend?: () => Promise<void>; className?: string }) {
  const [, start] = useTransition();
  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={() => {
        if (onSend) start(() => onSend());
      }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" /></svg>
      {label}
    </a>
  );
}

export function AutoSubmitSelect({ name, defaultValue, children, className }: { name: string; defaultValue?: string; children: React.ReactNode; className?: string }) {
  return (
    <select name={name} defaultValue={defaultValue} className={className} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {children}
    </select>
  );
}

type NavItem = { href: string; label: string; icon: React.ReactNode };
export function NavLinks({ items, className }: { items: NavItem[]; className: string }) {
  const path = usePathname();
  return (
    <nav className={className}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={path === i.href || path.startsWith(i.href + "/") ? "on" : ""}>
          {i.icon}
          <span>{i.label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function BackInput() {
  const path = usePathname();
  return <input type="hidden" name="back" value={path} />;
}
