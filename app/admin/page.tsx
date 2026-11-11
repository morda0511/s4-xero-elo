import { adminConfigured, isAdmin } from "@/lib/auth";
import { hasDb, loadAllPlayerNames, loadCrewFromDb } from "@/lib/db";
import { relative } from "@/lib/format";
import { addCrewAction, loginAction, logoutAction, removeCrewAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false } };

export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;

  if (!adminConfigured() || !hasDb()) {
    return (
      <div className="card" style={{ maxWidth: 560 }}>
        <h1>Admin</h1>
        <p className="sub">
          Zum Freischalten in Vercel <code>ADMIN_PASSWORD</code> und eine Datenbank (<code>DATABASE_URL</code>) einrichten,
          dann neu deployen.
        </p>
      </div>
    );
  }

  if (!(await isAdmin())) {
    return (
      <form action={loginAction} className="card" style={{ maxWidth: 400, display: "grid", gap: 12 }}>
        <h1>Admin-Login</h1>
        {sp.error && <p className="neg" style={{ margin: 0 }}>Falsches Passwort.</p>}
        <input type="password" name="password" placeholder="Passwort" autoFocus required />
        <button className="primary" type="submit">
          Einloggen
        </button>
      </form>
    );
  }

  const [crew, seen] = await Promise.all([loadCrewFromDb(), loadAllPlayerNames()]);
  const crewSet = new Set(crew.map((c) => c.toLowerCase()));
  const stats = new Map(seen.map((s) => [s.name.toLowerCase(), s]));
  const suggestions = seen.filter((s) => !crewSet.has(s.name.toLowerCase())).slice(0, 40);
  const share = Number(process.env.CREW_MIN_SHARE ?? 1);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Crew verwalten</h1>
          <p className="sub">
            {crew.length
              ? `${crew.length} Mitglieder. Es zählen nur Matches, in denen ${share >= 1 ? "alle Spieler" : `mindestens ${Math.round(share * 100)} % der Spieler`} aus der Crew sind.`
              : "Noch niemand eingetragen. Solange die Liste leer ist, zählen alle Spieler."}
          </p>
        </div>
        <form action={logoutAction}>
          <button type="submit">Ausloggen</button>
        </form>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="grid">
          <form action={addCrewAction} className="card" style={{ display: "grid", gap: 10 }}>
            <h2 style={{ margin: 0 }}>Spieler hinzufügen</h2>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Ingame-Namen oder Profil-Links (xero.gg/player/Name). Mehrere durch Komma oder je eine Zeile.
            </p>
            <textarea
              name="names"
              rows={4}
              placeholder={"Kaito, Mira\nZed"}
              style={{ font: "inherit", color: "var(--text)", background: "var(--card2)", border: "1px solid var(--line)", borderRadius: 10, padding: 10 }}
            />
            <button className="primary" type="submit">
              Hinzufügen
            </button>
          </form>

          {suggestions.length > 0 && (
            <div className="card">
              <h2>Schon in Matches gesehen</h2>
              <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
                Antippen, um sie zur Crew hinzuzufügen.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {suggestions.map((s) => (
                  <form key={s.name} action={addCrewAction}>
                    <input type="hidden" name="names" value={s.name} />
                    <button type="submit" style={{ padding: "5px 10px", fontSize: 13 }}>
                      + {s.name} <span className="muted">({s.games})</span>
                    </button>
                  </form>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card tight">
          <h2 style={{ padding: "16px 16px 0" }}>Crew ({crew.length})</h2>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th className="num">Matches</th>
                <th className="hide-sm">Zuletzt</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {crew.map((name) => {
                const s = stats.get(name.toLowerCase());
                return (
                  <tr key={name}>
                    <td style={{ fontWeight: 700 }}>{name}</td>
                    <td className="num">{s?.games ?? <span className="muted">0</span>}</td>
                    <td className="hide-sm muted">{s ? relative(s.last) : "noch nie"}</td>
                    <td className="num">
                      <form action={removeCrewAction}>
                        <input type="hidden" name="name" value={name} />
                        <button type="submit" style={{ padding: "4px 10px", fontSize: 12 }}>
                          Entfernen
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
