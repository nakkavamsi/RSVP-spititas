-- One RSVP per resident name + address pair (not name alone or address alone).
-- Lets different households at the same address RSVP, and same name at different
-- addresses. Prevents locking a neighbor out when only one field matches.

drop index if exists rsvps_resident_name_lower_uidx;
drop index if exists rsvps_address_unit_lower_uidx;

-- Keep the earliest row when both name and address already collide.
delete from rsvps
where id in (
  select id
  from (
    select
      id,
      row_number() over (
        partition by lower(resident_name), lower(address_unit)
        order by created_at asc, id asc
      ) as rn
    from rsvps
  ) ranked
  where rn > 1
);

create unique index if not exists rsvps_resident_name_address_lower_uidx
  on rsvps (lower(resident_name), lower(address_unit));
