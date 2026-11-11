"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/", "Rangliste"],
  ["/matches", "Matches"],
  ["/evenings", "Spielabende"],
  ["/duos", "Duos & Teams"],
  ["/h2h", "Head-to-Head"],
  ["/balancer", "Team-Balancer"],
  ["/seasons", "Saisons"],
  ["/about", "So funktioniert's"],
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
