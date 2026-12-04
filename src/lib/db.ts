import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

type DbGlobal = {
  __rsvpPgPool?: pg.Pool;
  __rsvpPglite?: Promise<PGlite>;
};

const dbGlobal = globalThis as typeof globalThis & DbGlobal;

/**
 * Read DATABASE_URL at call time via a dynamic key.
 * Next.js can inline `process.env.DATABASE_URL` at build time; a static empty
 * value would keep the published app on sample PGlite even when the platform
 * attaches Postgres at runtime.
 */
function getDatabaseUrl(): string {
  return (process.env["DATABASE_URL"] ?? "").trim();
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const databaseUrl = getDatabaseUrl();
  if (databaseUrl !== "") {
    dbGlobal.__rsvpPgPool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
    });
    return (await dbGlobal.__rsvpPgPool.query(text, params)).rows as T[];
  }
  dbGlobal.__rsvpPglite ??= startLocal().catch((error: unknown) => {
    dbGlobal.__rsvpPglite = undefined;
    throw error;
  });
  return (await (await dbGlobal.__rsvpPglite).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}

export function isSampleDataMode(): boolean {
  return getDatabaseUrl() === "";
}
