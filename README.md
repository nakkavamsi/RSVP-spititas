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

# push helper removed; use git push with granted access
