import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  BIND_COOKIE,
  beginFormBind,
  formBindCookieOptions,
  issueFormChallenge,
} from "@/lib/form-challenge";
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
    if (!existingBind) {
      const started = await beginFormBind();
      if (!started.ok) {
        return NextResponse.json(
          {
            ...snapshot,
            formTicket: "",
            formIssuedAt: 0,
            rsvpOpen: true,
            error: started.error,
          },
          { status: 429, headers: { "Cache-Control": "no-store" } },
        );
      }
      const response = NextResponse.json(
        {
          ...snapshot,
          formTicket: "",
          formIssuedAt: 0,
          rsvpOpen: true,
          bindPending: true,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
      response.cookies.set(formBindCookieOptions(started.bindId));
      return response;
    }

    const issued = await issueFormChallenge(existingBind);
    if (!issued.ok) {
      return NextResponse.json(
        {
          ...snapshot,
          formTicket: "",
          formIssuedAt: 0,
          rsvpOpen: true,
          error: issued.error,
        },
        { status: 429, headers: { "Cache-Control": "no-store" } },
      );
    }

    const response = NextResponse.json(
      {
        ...snapshot,
        formTicket: issued.challenge.formTicket,
        formIssuedAt: issued.challenge.formIssuedAt,
        rsvpOpen: true,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(formBindCookieOptions(issued.challenge.bindId));
    return response;
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Please wait a moment and refresh.";
    return NextResponse.json(
      {
        ...snapshot,
        formTicket: "",
        formIssuedAt: 0,
        rsvpOpen: true,
        error: message,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
