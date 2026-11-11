import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "S4 Xero ELO", template: "%s · S4 Xero ELO" },
  description: "ELO-Rangliste, Spielerprofile, Head-to-Head und Team-Balancer für S4 League Touchdown auf Xero.",
};

export const viewport: Viewport = { themeColor: "#070a12", colorScheme: "dark" };

const LINKS = [
  ["/", "Rangliste"],
  ["/matches", "Matches"],
  ["/h2h", "Head-to-Head"],
  ["/balancer", "Team-Balancer"],
  ["/seasons", "Saisons"],
  ["/about", "So funktioniert's"],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        <nav className="nav">
          <div className="container nav-inner">
            <Link href="/" className="brand">
              <span className="logo">S4</span>
              <span className="txt">Xero ELO</span>
            </Link>
            <div className="nav-links">
              {LINKS.map(([href, label]) => (
                <Link key={href} href={href}>
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </nav>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
