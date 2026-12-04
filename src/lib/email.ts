const COMMITTEE_EMAIL = "spiritasranch.socialcommittee@gmail.com";

/**
 * Clean common secret-store paste artifacts without logging the value.
 * Strips wrapping quotes, accidental "Bearer " prefixes, and zero-width chars.
 */
export function sanitizeResendApiKey(raw: string): string {
  let key = raw.trim().replace(/[\u200B-\u200D\uFEFF]/g, "");
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }
  if (/^bearer\s+/i.test(key)) {
    key = key.replace(/^bearer\s+/i, "").trim();
  }
  return key;
}

export function committeeEmail(): string {
  const override = process.env.RSVP_NOTIFY_EMAIL?.trim() ?? "";
  return override === "" ? COMMITTEE_EMAIL : override;
}

export function isEmailConfigured(): boolean {
  return sanitizeResendApiKey(process.env.RESEND_API_KEY ?? "") !== "";
}

type SendCsvResult =
  | { ok: true }
  | { ok: false; error: string };

export async function emailRsvpCsv(
  csv: string,
  rowCount: number,
): Promise<SendCsvResult> {
  const apiKey = sanitizeResendApiKey(process.env.RESEND_API_KEY ?? "");
  if (apiKey === "") {
    return {
      ok: false,
      error:
        "Email is not configured. Set the RESEND_API_KEY secret in Cursor (Dashboard → Secrets), then republish.",
    };
  }
  if (!/^re_[A-Za-z0-9_]+/.test(apiKey)) {
    return {
      ok: false,
      error:
        "RESEND_API_KEY does not look like a Resend key (should start with re_). Update it in Cursor Secrets — do not paste the key in chat.",
    };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Spiritas RSVP <onboarding@resend.dev>";
  const to = committeeEmail();
  const filename = "spiritas-winter-holiday-rsvps.csv";
  const subject = `Spiritas Winter Holiday RSVPs (${rowCount})`;
  const text =
    rowCount === 0
      ? "Attached CSV export — there are currently no RSVP responses stored."
      : `Attached CSV export with ${rowCount} RSVP response${rowCount === 1 ? "" : "s"}.`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
      attachments: [
        {
          filename,
          content: Buffer.from(csv, "utf8").toString("base64"),
        },
      ],
    }),
  });

  if (!response.ok) {
    let detail = `Email provider returned ${response.status}.`;
    try {
      const payload = (await response.json()) as { message?: string };
      if (payload.message) detail = payload.message;
    } catch {
      // keep status-based detail
    }
    if (/api key is invalid/i.test(detail) || response.status === 401) {
      return {
        ok: false,
        error:
          "Resend rejected RESEND_API_KEY (invalid, revoked, or incomplete). Create a new Sending-access key at resend.com/api-keys, update the Cursor secret RESEND_API_KEY (do not paste it in chat), then try Email CSV again.",
      };
    }
    return { ok: false, error: detail };
  }

  return { ok: true };
}
