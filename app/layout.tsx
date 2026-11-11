import type { Metadata, Viewport } from "next";
import { Orbitron, Rajdhani } from "next/font/google";
import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";
import "./globals.css";

const orbitron = Orbitron({ subsets: ["latin"], weight: ["500", "700", "900"], variable: "--font-orbitron", display: "swap" });
const rajdhani = Rajdhani({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-rajdhani", display: "swap" });

export const metadata: Metadata = {
  title: { default: "S4 Xero ELO", template: "%s · S4 Xero ELO" },
  description: "ELO-Rangliste, Spielerprofile, Head-to-Head und Team-Balancer für S4 League Touchdown auf Xero.",
};

export const viewport: Viewport = { themeColor: "#0b0d1c", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${orbitron.variable} ${rajdhani.variable}`}>
      <body>
        <nav className="nav">
          <div className="container nav-inner">
            <Link href="/" className="brand">
              <span className="logo">S4</span>
              <span className="txt text-neon">XERO ELO</span>
            </Link>
            <NavLinks />
          </div>
        </nav>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
