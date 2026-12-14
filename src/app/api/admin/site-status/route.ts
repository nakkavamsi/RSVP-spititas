import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import {
  getSiteStatus,
  setPublicFeedbackOpen,
  setPublicSiteOpen,
} from "@/lib/site-settings";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const status = await getSiteStatus();
  return NextResponse.json(status);
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const record = body as Record<string, unknown>;
  const hasSite = typeof record.publicSiteOpen === "boolean";
  const hasFeedback = typeof record.publicFeedbackOpen === "boolean";

  if (!hasSite && !hasFeedback) {
    return NextResponse.json(
      {
        error:
          "Send { publicSiteOpen: true | false } and/or { publicFeedbackOpen: true | false }.",
      },
      { status: 400 },
    );
  }

  let status = await getSiteStatus();
  if (hasSite) {
    status = await setPublicSiteOpen(record.publicSiteOpen as boolean);
  }
  if (hasFeedback) {
    status = await setPublicFeedbackOpen(record.publicFeedbackOpen as boolean);
  }

  return NextResponse.json({
    ok: true,
    ...status,
  });
}
