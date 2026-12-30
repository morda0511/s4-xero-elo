"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { popupLoginAction, popupLogoutAction } from "@/app/admin/actions";

/** Knopf oben rechts: öffnet ein kleines Login-Fenster; als Admin stehen dort Admin-Bereich und Abmelden. */
export function LoginBox({ admin }: { admin: boolean }) {
  const [open, setOpen] = useState(false);
  const [error, action, pending] = useActionState(popupLoginAction, "");
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [path, admin]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const click = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", key);
    window.addEventListener("mousedown", click);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("mousedown", click);
    };
  }, [open]);

  const label = admin ? "Als Admin angemeldet" : "Anmelden";
  return (
    <div className="login-box" ref={box}>
      <button type="button" className={`login-btn${admin ? " on" : ""}`} aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
        </svg>
      </button>
      {open &&
        (admin ? (
          <div className="login-pop">
            <b>Als Admin angemeldet</b>
            <Link className="link" href="/admin" onClick={() => setOpen(false)}>
              Admin-Bereich
            </Link>
            <form action={popupLogoutAction}>
              <button type="submit">Abmelden</button>
            </form>
          </div>
        ) : (
          <form action={action} className="login-pop">
            <b>Admin-Login</b>
            {error && <span className="neg">{error}</span>}
            <input type="text" name="user" placeholder="Benutzername" autoComplete="username" autoFocus required />
            <input type="password" name="password" placeholder="Passwort" autoComplete="current-password" required />
            <button className="primary" type="submit" disabled={pending}>
              Anmelden
            </button>
          </form>
        ))}
    </div>
  );
}
