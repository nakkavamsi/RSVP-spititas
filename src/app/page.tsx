import { FeedbackForm } from "@/components/FeedbackForm";
import { Snowfall } from "@/components/Snowfall";
import { isSampleDataMode } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const sampleMode = isSampleDataMode();

  return (
    <main className="page">
      <Snowfall />

      <section className="hero hero-compact">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-copy">
          <p className="brand">Spiritas Ranch</p>
          <h1>Event feedback</h1>
          <p className="support">
            Winter Holiday Night · tell us how the evening went
          </p>
          <div className="cta-group">
            <a className="ghost-btn" href="/rsvp">
              RSVP home
            </a>
          </div>
        </div>
      </section>

      <section
        className="rsvp-section"
        id="feedback"
        aria-labelledby="feedback-title"
      >
        <div className="rsvp-intro">
          <h2 id="feedback-title">Share anonymous feedback</h2>
          <p>
            Rate vendors, the social committee, the outdoor movie, and the
            overall evening. Your name is not collected.
          </p>
          {sampleMode ? (
            <p className="sample-banner">
              Temporary sample data — Postgres is not connected in this
              environment.
            </p>
          ) : null}
        </div>
        <FeedbackForm />
      </section>

      <footer className="site-footer">
        <div className="footer-brand">
          <p>Spiritas Ranch · Little Elm</p>
          <p>
            Questions?{" "}
            <a href="mailto:spiritasranch.socialcommittee@gmail.com">
              spiritasranch.socialcommittee@gmail.com
            </a>
          </p>
        </div>
        <div className="footer-bottom">
          <div className="footer-links">
            <a className="admin-link" href="/rsvp">
              RSVP home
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
