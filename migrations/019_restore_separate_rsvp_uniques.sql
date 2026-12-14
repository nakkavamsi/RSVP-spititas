-- Restore separate case-insensitive uniqueness for resident name and for address.
-- Public RSVP stays held via public_site_open; this only restores DB rules for when
-- organizers reopen RSVP later.

drop index if exists rsvps_resident_name_address_lower_uidx;

-- If composite-only period allowed same name at different addresses (or same
-- address with different names), keep the earliest row per field.
delete from rsvps
where id in (
  select id
  from (
    select
      id,
      row_number() over (
        partition by lower(resident_name)
        order by created_at asc, id asc
      ) as rn
    from rsvps
  ) ranked
  where rn > 1
);

delete from rsvps
where id in (
  select id
  from (
    select
      id,
      row_number() over (
        partition by lower(address_unit)
        order by created_at asc, id asc
      ) as rn
    from rsvps
  ) ranked
  where rn > 1
);

create unique index if not exists rsvps_resident_name_lower_uidx
  on rsvps (lower(resident_name));

create unique index if not exists rsvps_address_unit_lower_uidx
  on rsvps (lower(address_unit));

-- Keep RSVP offline / on hold (feedback-first app).
insert into site_settings (key, value, updated_at)
values ('public_site_open', 'false', now())
on conflict (key) do update
  set value = 'false',
      updated_at = now();
