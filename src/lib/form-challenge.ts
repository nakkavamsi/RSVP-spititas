import { createHmac, timingSafeEqual } from "node:crypto";

const MIN_FILL_MS = 2_500;
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

function challengeSecret(): string {
  return (
    process.env["RSVP_FORM_SECRET"]?.trim() ||
    process.env["RSVP_ADMIN_PASSWORD"]?.trim() ||
    "local-dev-form-secret"
  );
}

function sign(issuedAt: number): string {
  return createHmac("sha256", challengeSecret())
    .update(`rsvp-form:${issuedAt}`)
    .digest("hex");
}

/** Issue a form timing challenge — no IP / network keying. */
export function issueFormChallenge(): { formChallenge: string; formIssuedAt: number } {
  const formIssuedAt = Date.now();
  return { formChallenge: sign(formIssuedAt), formIssuedAt };
}

/**
 * Verify the guest loaded the form, waited a bit, and is within a valid window.
 * Blocks empty-script bots without per-network rate limits.
 */
export function verifyFormChallenge(
  challenge: unknown,
  issuedAtRaw: unknown,
): { ok: true } | { ok: false; error: string } {
  const formChallenge = String(challenge ?? "").trim();
  const formIssuedAt = Number(issuedAtRaw);
  if (
    !/^[a-f0-9]{64}$/i.test(formChallenge) ||
    !Number.isFinite(formIssuedAt) ||
    formIssuedAt <= 0
  ) {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }

  const age = Date.now() - formIssuedAt;
  if (age < MIN_FILL_MS) {
    return {
      ok: false,
      error: "Please take a moment to finish the form, then try again.",
    };
  }
  if (age > MAX_AGE_MS) {
    return {
      ok: false,
      error: "This form expired. Please refresh the page and try again.",
    };
  }

  const expected = sign(formIssuedAt);
  try {
    const a = Buffer.from(formChallenge, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return {
        ok: false,
        error: "Please refresh the page and try submitting again.",
      };
    }
  } catch {
    return {
      ok: false,
      error: "Please refresh the page and try submitting again.",
    };
  }

  return { ok: true };
}
