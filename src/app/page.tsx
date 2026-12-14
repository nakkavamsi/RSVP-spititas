import { FeedbackForm } from "@/components/FeedbackForm";
import { Snowfall } from "@/components/Snowfall";
import { isSampleDataMode } from "@/lib/db";
import { isPublicFeedbackOpen } from "@/lib/site-settings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const sampleMode = isSampleDataMode();
  const publicFeedbackOpen = await isPublicFeedbackOpen();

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
            {publicFeedbackOpen ? (
              <a className="ghost-btn" href="/rsvp">
                Event details
              </a>
            ) : (
              <>
                <p className="cta cta-disabled" role="status">
                  Feedback is closed
                </p>
                <a className="ghost-btn" href="/rsvp">
                  Event details
                </a>
              </>
            )}
          </div>
        </div>
      </section>

      <section
        className="rsvp-section"
        id="feedback"
        aria-labelledby="feedback-title"
      >
        <div className="rsvp-intro">
          <h2 id="feedback-title">
            {publicFeedbackOpen
              ? "Share anonymous feedback"
              : "Feedback is closed"}
          </h2>
          {publicFeedbackOpen ? (
            <p>
              Rate vendors, organizing and coordinating an event as a social
              committee, the outdoor movie, and the overall evening — and tell
              us what events you&apos;d like next. Your name is not collected.
            </p>
          ) : (
            <p>
              Online feedback is offline for now. Organizers can reopen it from
              admin anytime.
            </p>
          )}
          {sampleMode ? (
            <p className="sample-banner">
              Temporary sample data — Postgres is not connected in this
              environment.
            </p>
          ) : null}
          {!publicFeedbackOpen ? (
            <p className="sample-banner" role="status">
              Feedback submissions are paused. Thank you for attending Winter
              Holiday Night.
            </p>
          ) : null}
        </div>
        {publicFeedbackOpen ? (
          <FeedbackForm />
        ) : (
          <div className="closed-panel" role="status">
            <p className="closed-kicker">Feedback offline</p>
            <p>
              We are not collecting new ratings right now. Email{" "}
              <a href="mailto:spiritasranch.socialcommittee@gmail.com">
                spiritasranch.socialcommittee@gmail.com
              </a>{" "}
              with questions, or visit the{" "}
              <a href="/rsvp">RSVP home</a> for event details.
            </p>
          </div>
        )}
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
              Event details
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
