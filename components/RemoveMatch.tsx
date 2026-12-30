"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { removeMatchAction } from "@/app/admin/actions";

/**
 * Nur für den Admin: Match aus der Wertung nehmen. Erst aufklappen, dann bestätigen (gegen Verklicken).
 * Die Karte verschwindet sofort (CSS: .match-row:has(.adm-x.busy)), gespeichert wird im Hintergrund.
 * Klappt das Speichern nicht, taucht sie wieder auf und es kommt eine Fehlermeldung.
 */
export function RemoveMatch({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = usePathname();
  const router = useRouter();

  async function remove() {
    setBusy(true);
    setError("");
    const msg = await removeMatchAction(id).catch(() => "Speichern fehlgeschlagen. Bitte die Seite neu laden und nochmal versuchen.");
    if (msg) {
      setError(msg);
      setBusy(false);
    } else if (path.startsWith("/match/")) {
      router.push("/matches");
    }
  }

  return (
    <details className={`adm-x${busy ? " busy" : ""}`}>
      <summary>✕ Entfernen</summary>
      {error && <p className="neg">{error}</p>}
      <button type="button" onClick={remove} disabled={busy}>
        {busy ? "Wird entfernt …" : "Wirklich entfernen"}
      </button>
    </details>
  );
}
