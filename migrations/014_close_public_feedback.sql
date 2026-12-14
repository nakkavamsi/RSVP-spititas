-- Organizer kill switch for the public feedback form (independent of RSVP).
-- Defaults open so existing deployments stay accepting feedback until closed.
insert into site_settings (key, value)
values ('public_feedback_open', 'true')
on conflict (key) do nothing;
