import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL fehlt (in .env.local eintragen)");
  const sql = postgres(url, { ssl: "require" });
  await sql.unsafe(readFileSync(join(process.cwd(), "db/schema.sql"), "utf8"));
  const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM seasons`;
  if (n === 0) {
    const start = new Date();
    start.setUTCDate(1);
    await sql`INSERT INTO seasons (name, starts_at) VALUES ('Saison 1', ${start.toISOString().slice(0, 10)})`;
    console.log("Saison 1 angelegt (ab Monatsanfang).");
  }
  console.log("Datenbank bereit.");
  await sql.end();
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
