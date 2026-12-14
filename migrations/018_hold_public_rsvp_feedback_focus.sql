-- Hold public RSVP for now; this app is focused on event feedback.
-- Organizers can reopen RSVP anytime from admin.
insert into site_settings (key, value, updated_at)
values ('public_site_open', 'false', now())
on conflict (key) do update
  set value = 'false',
      updated_at = now();

insert into site_settings (key, value)
values ('public_feedback_open', 'true')
on conflict (key) do nothing;
