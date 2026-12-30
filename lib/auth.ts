import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "s4_admin";

// Standard-Zugang für die Crew: Benutzer "admin", Passwort "Academia" (in Vercel mit ADMIN_USER / ADMIN_PASSWORD änderbar).
const USER = () => process.env.ADMIN_USER ?? "admin";
const PASS = () => process.env.ADMIN_PASSWORD ?? "Academia";

const token = (user: string, pw: string) => createHash("sha256").update(`s4-elo:${user}:${pw}`).digest("hex");

export function adminConfigured() {
  return true;
}

export function checkLogin(user: string, pw: string) {
  const a = Buffer.from(token(user.trim().toLowerCase(), pw));
  const b = Buffer.from(token(USER().toLowerCase(), PASS()));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isAdmin() {
  return (await cookies()).get(COOKIE)?.value === token(USER().toLowerCase(), PASS());
}

export async function login() {
  (await cookies()).set(COOKIE, token(USER().toLowerCase(), PASS()), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}
