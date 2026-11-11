"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, isAdmin, login, logout } from "@/lib/auth";
import { addCrewMembers, removeCrewMember } from "@/lib/db";

export async function loginAction(form: FormData) {
  if (!checkPassword(String(form.get("password") ?? ""))) redirect("/admin?error=1");
  await login();
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin");
}

/** Akzeptiert Namen oder Profil-Links wie https://xero.gg/player/Malena/matches → "Malena". */
function nameFromInput(s: string): string {
  const m = s.trim().match(/xero\.gg\/player\/([^/?#\s]+)/i);
  if (!m) return s.trim();
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return m[1];
  }
}

/** Mehrere Namen auf einmal: durch Komma, Semikolon oder Zeilenumbruch getrennt. */
export async function addCrewAction(form: FormData) {
  if (!(await isAdmin())) redirect("/admin");
  const names = String(form.get("names") ?? "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .map(nameFromInput)
    .filter((s) => s.length > 0 && s.length <= 32);
  if (names.length) await addCrewMembers([...new Set(names)]);
  revalidateTag("matches");
  revalidatePath("/admin");
}

export async function removeCrewAction(form: FormData) {
  if (!(await isAdmin())) redirect("/admin");
  await removeCrewMember(String(form.get("name")));
  revalidateTag("matches");
  revalidatePath("/admin");
}
