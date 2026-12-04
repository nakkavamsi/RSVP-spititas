const COMMITTEE_EMAIL = "spiritasranch.socialcommittee@gmail.com";

export function committeeEmail(): string {
  const override = process.env.RSVP_NOTIFY_EMAIL?.trim() ?? "";
  return override === "" ? COMMITTEE_EMAIL : override;
}

export function isEmailConfigured(): boolean {
  return (process.env.RESEND_API_KEY?.trim() ?? "") !== "";
}

type SendCsvResult =
  | { ok: true }
  | { ok: false; error: string };

export async function emailRsvpCsv(
  csv: string,
  rowCount: number,
): Promise<SendCsvResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  if (apiKey === "") {
    return {
      ok: false,
      error: "Email is not configured. Add the RESEND_API_KEY secret.",
    };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "Spiritas RSVP <onboarding@resend.dev>";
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
    return { ok: false, error: detail };
  }

  return { ok: true };
}
