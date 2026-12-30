import { AdminMatches } from "@/components/AdminMatches";
import { isAdmin } from "@/lib/auth";
import { githubConfigured, listCrew } from "@/lib/crewStore";
import { hasDb } from "@/lib/db";
import { addCrewAction, loginAction, logoutAction, removeCrewAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false } };

export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string; msg?: string; all?: string }> }) {
  const sp = await searchParams;

  if (!(await isAdmin())) {
    return (
      <form action={loginAction} className="card" style={{ maxWidth: 420, display: "grid", gap: 12 }}>
        <h1>Admin-Login</h1>
        {sp.error && (
          <p className="neg" style={{ margin: 0 }}>
            Benutzername oder Passwort falsch.
          </p>
        )}
        <input type="text" name="user" placeholder="Benutzername" autoComplete="username" autoFocus required />
        <input type="password" name="password" placeholder="Passwort" autoComplete="current-password" required />
        <button className="primary" type="submit">
          Einloggen
        </button>
      </form>
    );
  }

  const canEdit = hasDb() || githubConfigured();
  let crew: string[] = [];
  let loadError: string | null = null;
  try {
    crew = await listCrew();
  } catch (e) {
    loadError = (e as Error).message;
  }

  return (
    <>
      <section className="page-hero">
        <div className="hero-top">
          <div>
            <p className="kicker">Verwaltung</p>
            <h1>Admin</h1>
            <p className="sub">Hier entfernst du Matches, die nicht zählen sollen, und verwaltest die Crew. Es zählen nur Matches, in denen ausschließlich Crew-Spieler spielen.</p>
          </div>
          <form action={logoutAction}>
            <button type="submit">Ausloggen</button>
          </form>
        </div>
      </section>

      {sp.msg && <div className="banner">{sp.msg}</div>}
      {loadError && <div className="banner">{loadError}</div>}
      {!canEdit && process.env.NODE_ENV === "development" && (
        <div className="banner">Lokaler Test: Matches entfernen geht hier. Die Crew ändern geht nur auf der Live-Seite.</div>
      )}
      {!canEdit && process.env.NODE_ENV !== "development" && (
        <div className="banner">
          Zum Ändern fehlt noch <code>GITHUB_TOKEN</code> in den Vercel-Einstellungen (Anleitung im Chat). Bis dahin siehst du nur die aktuelle Liste.
        </div>
      )}

      <AdminMatches showAll={sp.all === "1"} canEdit={canEdit || process.env.NODE_ENV === "development"} />

      <div className="grid g2 section" style={{ alignItems: "start" }}>
        <form action={addCrewAction} className="card" style={{ display: "grid", gap: 10 }}>
          <h2 style={{ margin: 0 }}>Spieler hinzufügen</h2>
          <p className="muted" style={{ margin: 0, fontSize: 15 }}>
            Ingame-Name oder Profil-Link (zum Beispiel <code>https://xero.gg/player/Name</code>). Mehrere durch Komma oder je eine Zeile.
          </p>
          <textarea
            name="names"
            rows={4}
            placeholder={"https://xero.gg/player/Kaito\nMira"}
            disabled={!canEdit}
            style={{ font: "inherit", color: "var(--text)", background: "oklch(0.2 0.045 268)", border: "1px solid var(--line-strong)", padding: 10 }}
          />
          <button className="primary" type="submit" disabled={!canEdit}>
            Hinzufügen
          </button>
        </form>

        <div className="card tight">
          <h2 style={{ padding: "16px 16px 0" }}>Crew ({crew.length})</h2>
          <div className="table-wrap">
            <table>
              <tbody>
                {crew.map((name) => (
                  <tr key={name}>
                    <td style={{ fontWeight: 700 }}>{name}</td>
                    <td className="num">
                      <form action={removeCrewAction}>
                        <input type="hidden" name="name" value={name} />
                        <button type="submit" disabled={!canEdit} style={{ padding: "4px 10px", fontSize: 12 }}>
                          Entfernen
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
