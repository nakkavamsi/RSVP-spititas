import Image from "next/image";
import { RsvpForm } from "@/components/RsvpForm";
import { Snowfall } from "@/components/Snowfall";
import { isSampleDataMode } from "@/lib/db";
import {
  isPublicFeedbackOpen,
  isPublicSiteOpen,
} from "@/lib/site-settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sampleMode = isSampleDataMode();
  const publicSiteOpen = await isPublicSiteOpen();
  const publicFeedbackOpen = await isPublicFeedbackOpen();

  return (
    <main className="page">
      <Snowfall />

      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-copy">
          <p className="brand">Spiritas Ranch</p>
          <h1>Winter Holiday Night</h1>
          <p className="support">
            Saturday, December 12 · 5:00–9:00 PM
            <span className="support-break" aria-hidden="true" />
            Lot across the Amenity Center · Little Elm
          </p>
          <p className="support-note">
            Outdoor movie, kid games, hot chocolate, and food for neighbors.
            The Polar Express movie starts at 6:00 PM.
          </p>
          <div className="cta-group">
            {publicSiteOpen ? (
              <>
                <a className="cta" href="#rsvp">
                  RSVP for the evening
                </a>
                {publicFeedbackOpen ? (
                  <a className="ghost-btn hero-feedback-link" href="/">
                    Share event feedback
                  </a>
                ) : (
                  <p className="cta cta-disabled" role="status">
                    Feedback is closed
                  </p>
                )}
              </>
            ) : (
              <>
                {publicFeedbackOpen ? (
                  <a className="cta" href="/">
                    Share event feedback
                  </a>
                ) : (
                  <p className="cta cta-disabled" role="status">
                    Feedback is closed
                  </p>
                )}
                <p className="cta cta-disabled" role="status">
                  Online RSVP is on hold
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="rsvp-section" id="rsvp" aria-labelledby="rsvp-title">
        <div className="rsvp-intro">
          <h2 id="rsvp-title">
            {publicSiteOpen ? "Save your spot" : "RSVP is on hold"}
          </h2>
          {publicSiteOpen ? (
            <p>
              Tell us who’s coming so we can plan cocoa, seating, food coupons,
              and movie audio for the neighborhood.
            </p>
          ) : (
            <p>
              Online RSVP is set aside for now while we collect event feedback.
              {publicFeedbackOpen
                ? " Please use the feedback page to share ratings and comments."
                : " Event feedback is also closed right now."}
            </p>
          )}
          {sampleMode ? (
            <p className="sample-banner">
              Temporary sample data — Postgres is not connected in this
              environment.
            </p>
          ) : null}
          {!publicSiteOpen ? (
            <p className="sample-banner" role="status">
              RSVP submissions are on hold. Organizers can reopen RSVP from
              admin anytime
              {publicFeedbackOpen
                ? "; feedback remains available."
                : ". Feedback is also closed."}
            </p>
          ) : null}
        </div>
        {publicSiteOpen ? (
          <RsvpForm />
        ) : (
          <div className="closed-panel" role="status">
            <p className="closed-kicker">RSVP on hold</p>
            <p>
              {publicFeedbackOpen ? (
                <>
                  Please use the{" "}
                  <a href="/">event feedback page</a> to rate vendors and the
                  evening.{" "}
                </>
              ) : (
                <>Online feedback is also closed for now. </>
              )}
              Email{" "}
              <a href="mailto:spiritasranch.socialcommittee@gmail.com">
                spiritasranch.socialcommittee@gmail.com
              </a>{" "}
              with other questions.
            </p>
          </div>
        )}
      </section>

      <footer className="site-footer">
        <div className="footer-brand">
          <p>Spiritas Ranch · Little Elm</p>
          <p>
            For any issue reach out to email:{" "}
            <a href="mailto:spiritasranch.socialcommittee@gmail.com">
              spiritasranch.socialcommittee@gmail.com
            </a>
          </p>
        </div>

        <section
          className="stay-connected"
          aria-labelledby="stay-connected-title"
        >
          <h2 id="stay-connected-title">Stay Connected With Us!</h2>
          <p>
            Join our community online for event updates, photos, and
            neighborhood news:
          </p>
          <ul className="social-links">
            <li>
              Facebook:{" "}
              <a
                href="https://www.facebook.com/share/g/1KLGuFsVBB/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Join our Facebook group
              </a>
            </li>
            <li>
              Instagram:{" "}
              <a
                href="https://www.instagram.com/spiritasranchlittleelm/?hl=en"
                target="_blank"
                rel="noopener noreferrer"
              >
                @spiritasranchlittleelm
              </a>
            </li>
            <li>
              WhatsApp:{" "}
              <a
                href="https://chat.whatsapp.com/IvpRhpghdukKgzSdP1QtUf"
                target="_blank"
                rel="noopener noreferrer"
              >
                Join our WhatsApp group
              </a>
            </li>
          </ul>

          <figure className="qr-panel">
            <Image
              src="/spiritas-stay-connected-qr.png"
              alt="QR codes for Spiritas Ranch Facebook, Instagram, and WhatsApp"
              width={1026}
              height={284}
              className="qr-image"
            />
            <figcaption>
              Tap a link or scan a QR code with your phone camera.
            </figcaption>
          </figure>
        </section>

        <div className="footer-bottom">
          <div className="footer-links">
            <a className="admin-link" href="/">
              Event feedback
            </a>
            <a className="admin-link" href="/admin">
              Organizer admin
            </a>
          </div>
          <p className="designer-credit">Designed by Vamsi Nakka</p>
        </div>
      </footer>
    </main>
  );
}
