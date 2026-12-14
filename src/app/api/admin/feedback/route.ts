import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import { listFeedbackRows, summarizeFeedback } from "@/lib/feedback-store";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rows = await listFeedbackRows();
  const summary = await summarizeFeedback(rows);
  return NextResponse.json({ rows, summary });
}
