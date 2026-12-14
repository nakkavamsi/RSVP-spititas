-- Bind hash lets us cap successful uses per browser ticket binder (no IP limits).
alter table form_tickets add column if not exists bind_hash text;

create index if not exists form_tickets_bind_hash_used_idx
  on form_tickets (bind_hash, used_at);
