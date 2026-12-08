-- Single-use RSVP form tickets (bot protection without IP rate limits).
create table if not exists form_tickets (
  token_hash text primary key,
  issued_at timestamptz not null default now(),
  used_at timestamptz
);

create index if not exists form_tickets_issued_at_idx on form_tickets (issued_at);
create index if not exists form_tickets_used_at_idx on form_tickets (used_at);
