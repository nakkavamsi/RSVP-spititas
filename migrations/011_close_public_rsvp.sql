-- Keep the public feedback page available while RSVP submissions stay offline.
-- Organizers can reopen RSVP anytime from admin.
insert into site_settings (key, value, updated_at)
values ('public_site_open', 'false', now())
on conflict (key) do update
  set value = 'false',
      updated_at = now();
