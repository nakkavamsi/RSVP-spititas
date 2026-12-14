import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { BIND_COOKIE, issueFormChallenge } from "@/lib/form-challenge";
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
    const jar = await cookies();
    const existingBind = jar.get(BIND_COOKIE)?.value ?? "";
    const challenge = issueFormChallenge(existingBind);
    const response = NextResponse.json(
      {
        ...snapshot,
        formTicket: challenge.formTicket,
        formIssuedAt: challenge.formIssuedAt,
        rsvpOpen: true,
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
      { ...snapshot, formTicket: "", formIssuedAt: 0, rsvpOpen: true, error: message },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
