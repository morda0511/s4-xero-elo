"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { InstallButton } from "./InstallButton";

const LINKS = [
  ["/", "Rangliste"],
  ["/matches", "Matches"],
  ["/evenings", "Spielabende"],
  ["/duos", "Duos & Teams"],
  ["/trophies", "Trophäen"],
  ["/h2h", "Head-to-Head"],
  ["/balancer", "Team-Balancer"],
  ["/tournament", "2v2-Turnier"],
  ["/seasons", "Saisons"],
] as const;

/** Am PC: Links in einer Reihe. Auf dem Handy: ein Knopf mit der aktuellen Seite, der ein Auswahlmenü aufklappt. */
export function NavLinks() {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? path === "/" || path.startsWith("/player") : path.startsWith(href));
  const current = LINKS.find(([href]) => isActive(href))?.[1] ?? "Menü";

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <div className="nav-menu">
      <InstallButton />
      <button type="button" className="nav-toggle" aria-expanded={open} aria-controls="nav-list" onClick={() => setOpen((o) => !o)}>
        <span>{current}</span>
        <span className="nav-caret" aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      <div id="nav-list" className={`nav-links${open ? " open" : ""}`}>
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className={isActive(href) ? "active" : undefined} onClick={() => setOpen(false)}>
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
