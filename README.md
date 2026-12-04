# Spiritas Ranch Winter Holiday RSVP

Public RSVP form for the Spiritas Ranch Winter Holiday Event (Saturday, December 12, 5–9 PM) with an organizer admin page and CSV export.

## Local development

```bash
npm install
env -u DATABASE_URL npm run dev
```

Without `DATABASE_URL`, the app uses in-memory PGlite and applies `migrations/` automatically.

Admin login requires `RSVP_ADMIN_PASSWORD` in the environment. When it is unset, admin access fails closed (no fallback password).

## Published app

- Declares Postgres via `cursor-app.json`
- Admin password from secret `RSVP_ADMIN_PASSWORD`
- Organizer CSV download at `/admin`
- Admin **Email CSV** sends the stored RSVP list to `spiritasranch.socialcommittee@gmail.com` when `RESEND_API_KEY` is set (optional `RESEND_FROM_EMAIL`, `RSVP_NOTIFY_EMAIL`)
- Admin **Close public RSVP** / **Reopen public RSVP** pauses or restores the public form without removing the Cursor publish (hosting unpublish is still done from the Cursor Publish UI if you need the whole app offline)
- Shareable RSVP QR image (not shown on the page): `/spiritas-rsvp-qr.png` → https://spiritas-rsvp.apps.grok.bot

# push helper removed; use git push with granted access
