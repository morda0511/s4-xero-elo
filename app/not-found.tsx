import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ textAlign: "center", padding: "80px 0" }}>
      <h1>Nicht gefunden</h1>
      <p className="sub">Diesen Spieler oder dieses Match gibt es (noch) nicht.</p>
      <p>
        <Link className="link" href="/">
          Zur Rangliste
        </Link>
      </p>
    </div>
  );
}
