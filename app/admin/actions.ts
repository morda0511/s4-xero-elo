"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { checkLogin, isAdmin, login, logout } from "@/lib/auth";
import { addCrew, removeCrew } from "@/lib/crewStore";
import { setExcluded } from "@/lib/excludeStore";

export async function loginAction(form: FormData) {
  if (!checkLogin(String(form.get("user") ?? ""), String(form.get("password") ?? ""))) redirect("/admin?error=1");
  await login();
  redirect("/admin");
}

/** Login-Fenster oben rechts: bleibt auf der aktuellen Seite. */
export async function popupLoginAction(_prev: string, form: FormData): Promise<string> {
  if (!checkLogin(String(form.get("user") ?? ""), String(form.get("password") ?? ""))) return "Benutzername oder Passwort falsch.";
  await login();
  revalidatePath("/", "layout");
  return "";
}

export async function popupLogoutAction() {
  await logout();
  revalidatePath("/", "layout");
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

/** Mehrere Namen oder Links auf einmal: durch Komma, Semikolon oder Zeilenumbruch getrennt. */
export async function addCrewAction(form: FormData) {
  if (!(await isAdmin())) redirect("/admin");
  const names = String(form.get("names") ?? "")
    .split(/[,;\n]/)
    .map(nameFromInput)
    .filter((s) => s.length > 0 && s.length <= 32);
  if (!names.length) redirect("/admin?msg=" + encodeURIComponent("Bitte einen Namen oder Profil-Link eintragen."));
  let msg: string;
  try {
    const { added, already } = await addCrew([...new Set(names)]);
    msg = added.length
      ? `Hinzugefügt: ${added.join(", ")}. In 1–2 Minuten ist es auf der Seite sichtbar.`
      : `${already.join(", ")} ist schon in der Crew.`;
  } catch (e) {
    msg = "Fehler: " + (e as Error).message;
  }
  revalidateTag("matches");
  revalidatePath("/admin");
  redirect("/admin?msg=" + encodeURIComponent(msg));
}

export async function removeCrewAction(form: FormData) {
  if (!(await isAdmin())) redirect("/admin");
  const name = String(form.get("name"));
  let msg: string;
  try {
    await removeCrew(name);
    msg = `${name} entfernt. In 1–2 Minuten ist es auf der Seite sichtbar.`;
  } catch (e) {
    msg = "Fehler: " + (e as Error).message;
  }
  revalidateTag("matches");
  revalidatePath("/admin");
  redirect("/admin?msg=" + encodeURIComponent(msg));
}

/** Angehakte Matches aus der Wertung nehmen bzw. wieder zurückholen. */
async function changeMatches(form: FormData, exclude: boolean) {
  if (!(await isAdmin())) redirect("/admin");
  const ids = form.getAll("id").map(String).filter(Boolean);
  if (!ids.length) redirect("/admin?msg=" + encodeURIComponent("Bitte erst ein Match anhaken."));
  let msg: string;
  try {
    await setExcluded(ids, exclude);
    const n = ids.length === 1 ? "1 Match" : `${ids.length} Matches`;
    msg = `${n} ${exclude ? "entfernt" : "wieder gewertet"}. In 1–2 Minuten ist es auf der Seite sichtbar.`;
  } catch (e) {
    msg = "Fehler: " + (e as Error).message;
  }
  revalidateTag("matches");
  revalidatePath("/", "layout");
  redirect("/admin?msg=" + encodeURIComponent(msg));
}

export async function excludeMatchesAction(form: FormData) {
  await changeMatches(form, true);
}

/** "Entfernen" direkt an einem Match (Matches- und Match-Seite). */
export async function removeMatchAction(form: FormData) {
  if (!(await isAdmin())) redirect("/admin");
  let msg: string;
  try {
    await setExcluded([String(form.get("id"))], true);
    msg = "Match entfernt. In 1–2 Minuten ist es weg (zurückholen kannst du es unter Admin).";
  } catch (e) {
    msg = "Fehler: " + (e as Error).message;
  }
  revalidateTag("matches");
  revalidatePath("/", "layout");
  redirect("/matches?msg=" + encodeURIComponent(msg));
}

export async function restoreMatchesAction(form: FormData) {
  await changeMatches(form, false);
}
