import { sql } from "@/lib/db";

const PUBLIC_SITE_OPEN_KEY = "public_site_open";
const PUBLIC_FEEDBACK_OPEN_KEY = "public_feedback_open";

export type SiteStatus = {
  publicSiteOpen: boolean;
  publicFeedbackOpen: boolean;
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

function toIso(value: string | Date | null | undefined): string | null {
  if (value == null) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

async function readSetting(
  key: string,
): Promise<{ value: string; updatedAt: string | Date } | null> {
  const rows = await sql<{ value: string; updated_at: string | Date }>(
    `select value, updated_at from site_settings where key = $1 limit 1`,
    [key],
  );
  const row = rows[0];
  if (!row) return null;
  return { value: row.value, updatedAt: row.updated_at };
}

/** Defaults open if a settings row is missing (pre-migration / sample). */
export async function getSiteStatus(): Promise<SiteStatus> {
  try {
    const [siteRow, feedbackRow] = await Promise.all([
      readSetting(PUBLIC_SITE_OPEN_KEY),
      readSetting(PUBLIC_FEEDBACK_OPEN_KEY),
    ]);

    const updatedCandidates = [siteRow?.updatedAt, feedbackRow?.updatedAt]
      .map(toIso)
      .filter((value): value is string => Boolean(value))
      .sort();

    return {
      publicSiteOpen: parseBool(siteRow?.value, true),
      publicFeedbackOpen: parseBool(feedbackRow?.value, true),
      updatedAt: updatedCandidates.at(-1) ?? null,
    };
  } catch {
    // Table may not exist yet in a stale process; fail open for reads.
    return {
      publicSiteOpen: true,
      publicFeedbackOpen: true,
      updatedAt: null,
    };
  }
}

export async function isPublicSiteOpen(): Promise<boolean> {
  return (await getSiteStatus()).publicSiteOpen;
}

export async function isPublicFeedbackOpen(): Promise<boolean> {
  return (await getSiteStatus()).publicFeedbackOpen;
}

async function setSetting(key: string, open: boolean): Promise<SiteStatus> {
  const value = open ? "true" : "false";
  await sql(
    `insert into site_settings (key, value, updated_at)
     values ($1, $2, now())
     on conflict (key) do update
       set value = excluded.value,
           updated_at = now()`,
    [key, value],
  );
  return getSiteStatus();
}

export async function setPublicSiteOpen(open: boolean): Promise<SiteStatus> {
  return setSetting(PUBLIC_SITE_OPEN_KEY, open);
}

export async function setPublicFeedbackOpen(
  open: boolean,
): Promise<SiteStatus> {
  return setSetting(PUBLIC_FEEDBACK_OPEN_KEY, open);
}
