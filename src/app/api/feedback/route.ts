import { NextResponse } from "next/server";
import { issueFormChallenge, verifyFormChallenge } from "@/lib/form-challenge";
import { normalizeFeedbackInput } from "@/lib/feedback";
import { listActiveVendors, saveFeedback } from "@/lib/feedback-store";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 32_768;

export async function GET() {
  const [vendors, challenge] = await Promise.all([
    listActiveVendors(),
    issueFormChallenge(),
  ]);
  return NextResponse.json(
    { vendors, ...challenge },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (rawText.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText) as unknown;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  if (String(record.website ?? "").trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  const challengeCheck = await verifyFormChallenge(
    record.formTicket ?? record.formChallenge,
  );
  if (!challengeCheck.ok) {
    return NextResponse.json({ error: challengeCheck.error }, { status: 400 });
  }

  const parsed = normalizeFeedbackInput(record);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const saved = await saveFeedback(parsed.data);
    return NextResponse.json({ ok: true, id: saved.id });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not save feedback.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
