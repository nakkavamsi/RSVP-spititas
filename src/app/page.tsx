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
        <div className="hero-media" aria-hidden="true">
          <Image
            src="/spiritas-winter-holiday-flyer.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="hero-image"
          />
          <div className="hero-veil" />
        </div>

        <div className="hero-copy">
          <p className="brand">Spiritas Ranch</p>
          <h1>Winter Holiday Night</h1>
          <p className="support">
            Saturday, December 12 · 5:00–9:00 PM · lots across the Amenity
            Center
          </p>
          <div className="cta-group">
            <a className="cta" href="#rsvp">
              RSVP for the evening
            </a>
          </div>
        </div>
      </section>

      <section className="details" aria-labelledby="details-title">
        <h2 id="details-title">An evening under the lights</h2>
        <p>
          Outdoor movie, kid games, hot chocolate, and food &amp; drinks for
          Spiritas Ranch neighbors in Little Elm. The Polar Express starts at
          6:00 PM.
        </p>
      </section>

      <section className="rsvp-section" id="rsvp" aria-labelledby="rsvp-title">
        <div className="rsvp-intro">
          <h2 id="rsvp-title">Save your spot</h2>
          <p>
            Tell us who’s coming so we can plan cocoa, seating, and movie
            audio for the neighborhood.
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
        <p>Spiritas Ranch · Little Elm · @spiritasranchlittleelm</p>
        <a href="/admin">Organizer admin</a>
      </footer>
    </main>
  );
}
