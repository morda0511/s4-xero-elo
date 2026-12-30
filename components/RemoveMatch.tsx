import { removeMatchAction } from "@/app/admin/actions";

/** Nur für den Admin: Match aus der Wertung nehmen. Erst aufklappen, dann bestätigen (gegen Verklicken). */
export function RemoveMatch({ id }: { id: string }) {
  return (
    <details className="adm-x">
      <summary>✕ Entfernen</summary>
      <form action={removeMatchAction}>
        <input type="hidden" name="id" value={id} />
        <button type="submit">Wirklich entfernen</button>
      </form>
    </details>
  );
}
