import { sql } from "@/lib/db";

const PUBLIC_SITE_OPEN_KEY = "public_site_open";

export type SiteStatus = {
  publicSiteOpen: boolean;
  updatedAt: string | null;
};

function parseBool(value: string | null | undefined, fallback: boolean): boolean {
  if (value == null) return fallback;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") {
    return true;
  }
  if (normalized === "false" || normalized === "0" || normalized === "no") {
    return false;
  }
  return fallback;
}

/** Defaults open if the settings row is missing (pre-migration / sample). */
export async function getSiteStatus(): Promise<SiteStatus> {
  try {
    const rows = await sql<{ value: string; updated_at: string | Date }>(
      `select value, updated_at from site_settings where key = $1 limit 1`,
      [PUBLIC_SITE_OPEN_KEY],
    );
    const row = rows[0];
    if (!row) {
      return { publicSiteOpen: true, updatedAt: null };
    }
    return {
      publicSiteOpen: parseBool(row.value, true),
      updatedAt:
        row.updated_at instanceof Date
          ? row.updated_at.toISOString()
          : String(row.updated_at),
    };
  } catch {
    // Table may not exist yet in a stale process; fail open for reads.
    return { publicSiteOpen: true, updatedAt: null };
  }
}

export async function isPublicSiteOpen(): Promise<boolean> {
  return (await getSiteStatus()).publicSiteOpen;
}

export async function setPublicSiteOpen(open: boolean): Promise<SiteStatus> {
  const value = open ? "true" : "false";
  await sql(
    `insert into site_settings (key, value, updated_at)
     values ($1, $2, now())
     on conflict (key) do update
       set value = excluded.value,
           updated_at = now()`,
    [PUBLIC_SITE_OPEN_KEY, value],
  );
  return getSiteStatus();
}
