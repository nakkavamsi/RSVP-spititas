import Image from "next/image";
import { RsvpForm } from "@/components/RsvpForm";
import { Snowfall } from "@/components/Snowfall";
import { isSampleDataMode } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const sampleMode = isSampleDataMode();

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
            Lots across the Amenity Center · Little Elm
          </p>
          <p className="support-note">
            Outdoor movie, kid games, hot chocolate, and food for neighbors.
            The Polar Express movie starts at 6:00 PM — bring your own popcorn,
            chairs, blankets, or anything else that keeps you comfortable.
          </p>
          <div className="cta-group">
            <a className="cta" href="#rsvp">
              RSVP for the evening
            </a>
          </div>
        </div>
      </section>

      <section className="rsvp-section" id="rsvp" aria-labelledby="rsvp-title">
        <div className="rsvp-intro">
          <h2 id="rsvp-title">Save your spot</h2>
          <p>
            Tell us who’s coming so we can plan cocoa, seating, food coupons,
            and movie audio for the neighborhood.
          </p>
          {sampleMode ? (
            <p className="sample-banner">
              Running on sample data locally until the published Postgres
              database is attached.
            </p>
          ) : null}
        </div>
        <RsvpForm />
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

        <a className="admin-link" href="/admin">
          Organizer admin
        </a>
      </footer>
    </main>
  );
}
