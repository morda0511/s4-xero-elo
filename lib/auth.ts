import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "s4_admin";

const token = (pw: string) => createHash("sha256").update(`s4-elo:${pw}`).digest("hex");

export function adminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function checkPassword(pw: string) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) return false;
  const a = Buffer.from(token(pw));
  const b = Buffer.from(token(real));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isAdmin() {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) return false;
  return (await cookies()).get(COOKIE)?.value === token(real);
}

export async function login() {
  (await cookies()).set(COOKIE, token(process.env.ADMIN_PASSWORD!), {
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
