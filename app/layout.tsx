import type { Metadata, Viewport } from "next";
import { Orbitron, Rajdhani } from "next/font/google";
import Link from "next/link";
import { LoginBox } from "@/components/LoginBox";
import { NavLinks } from "@/components/NavLinks";
import { RegisterSW } from "@/components/RegisterSW";
import { isAdmin } from "@/lib/auth";
import "./globals.css";

const orbitron = Orbitron({ subsets: ["latin"], weight: ["500", "700", "900"], variable: "--font-orbitron", display: "swap" });
const rajdhani = Rajdhani({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-rajdhani", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Xero Academia – ELO", template: "%s · Xero Academia" },
  description: "ELO-Rangliste, Spielerprofile, Spielabende, Duos & Teams für S4 League Touchdown auf Xero.",
  openGraph: {
    title: "Xero Academia – ELO",
    description: "Rangliste, Spielabende und Statistiken unserer S4-League-Crew.",
    images: [{ url: "/og.jpg", width: 1200, height: 630 }],
    type: "website",
  },
  twitter: { card: "summary_large_image", images: ["/og.jpg"] },
  applicationName: "Xero Academia",
  appleWebApp: { capable: true, title: "Xero Academia", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = { themeColor: "#0b0d1c", colorScheme: "dark", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const admin = await isAdmin();
  return (
    <html lang="de" className={`${orbitron.variable} ${rajdhani.variable}`}>
      <body>
        <RegisterSW />
        <nav className="nav">
          <div className="container nav-inner">
            <Link href="/" className="brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Xero Academia" width={200} height={56} className="brand-logo" />
            </Link>
            <NavLinks />
          </div>
          <LoginBox admin={admin} />
        </nav>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
