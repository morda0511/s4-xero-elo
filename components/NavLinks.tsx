"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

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

export function NavLinks() {
  const path = usePathname() ?? "/";
  return (
    <div className="nav-links">
      {LINKS.map(([href, label]) => {
        const active = href === "/" ? path === "/" || path.startsWith("/player") : path.startsWith(href);
        return (
          <Link key={href} href={href} className={active ? "active" : undefined}>
            {label}
          </Link>
        );
      })}
    </div>
  );
}
