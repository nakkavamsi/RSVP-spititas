import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  BIND_COOKIE,
  issueFormChallenge,
  verifyFormChallenge,
} from "@/lib/form-challenge";
import { normalizeFeedbackInput } from "@/lib/feedback";
import { listActiveVendors, saveFeedback } from "@/lib/feedback-store";
import { isPublicFeedbackOpen } from "@/lib/site-settings";
import { assertFeedbackAllowed } from "@/lib/submission-guards";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 16_384;

export async function GET() {
  const feedbackOpen = await isPublicFeedbackOpen();
  if (!feedbackOpen) {
    return NextResponse.json(
      {
        publicFeedbackOpen: false,
        vendors: [],
        formTicket: "",
        formIssuedAt: 0,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const vendors = await listActiveVendors();
  try {
    const jar = await cookies();
    const existingBind = jar.get(BIND_COOKIE)?.value ?? "";
    const challenge = issueFormChallenge(existingBind);
    const response = NextResponse.json(
      {
        publicFeedbackOpen: true,
        vendors,
        formTicket: challenge.formTicket,
        formIssuedAt: challenge.formIssuedAt,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set({
      name: BIND_COOKIE,
      value: challenge.bindId,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Please wait a moment and refresh.";
    return NextResponse.json(
      {
        publicFeedbackOpen: true,
        vendors,
        formTicket: "",
        formIssuedAt: 0,
        error: message,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  if (!(await isPublicFeedbackOpen())) {
    return NextResponse.json(
      {
        error:
          "Feedback is currently closed. Please check back later or contact the organizers.",
      },
      { status: 403 },
    );
  }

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

  const jar = await cookies();
  const challengeCheck = await verifyFormChallenge(
    record.formTicket ?? record.formChallenge,
    jar.get(BIND_COOKIE)?.value,
  );
  if (!challengeCheck.ok) {
    return NextResponse.json({ error: challengeCheck.error }, { status: 400 });
  }

  const parsed = normalizeFeedbackInput(record);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const allowed = await assertFeedbackAllowed();
  if (!allowed.ok) {
    return NextResponse.json({ error: allowed.error }, { status: 429 });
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
