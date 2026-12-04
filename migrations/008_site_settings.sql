-- Site-wide settings (public RSVP open/closed kill switch).
create table if not exists site_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

insert into site_settings (key, value)
values ('public_site_open', 'true')
on conflict (key) do nothing;
