import { NextResponse } from "next/server";
import { issueFormChallenge } from "@/lib/form-challenge";
import { getInventorySnapshot } from "@/lib/inventory";
import { isPublicSiteOpen } from "@/lib/site-settings";

export const runtime = "nodejs";

export async function GET() {
  const snapshot = await getInventorySnapshot();
  // When RSVP is offline, still return inventory for admin/UI, but do not mint
  // form tickets (feedback has its own ticket endpoint).
  if (!(await isPublicSiteOpen())) {
    return NextResponse.json(
      { ...snapshot, formTicket: "", formIssuedAt: 0, rsvpOpen: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const challenge = await issueFormChallenge();
    return NextResponse.json(
      { ...snapshot, ...challenge, rsvpOpen: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Please wait a moment and refresh.";
    return NextResponse.json(
      { ...snapshot, formTicket: "", formIssuedAt: 0, rsvpOpen: true, error: message },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
