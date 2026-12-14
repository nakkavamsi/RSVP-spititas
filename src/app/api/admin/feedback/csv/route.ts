import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin";
import { toFeedbackCsv } from "@/lib/feedback";
import { listFeedbackRows } from "@/lib/feedback-store";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const rows = await listFeedbackRows();
  const csv = toFeedbackCsv(rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="spiritas-winter-holiday-feedback.csv"',
      "Cache-Control": "no-store",
    },
  });
}
