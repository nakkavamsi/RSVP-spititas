-- Normalize whitespace so "Jane  Doe" and "Jane Doe" match.
update rsvps
set resident_name = trim(regexp_replace(resident_name, '\s+', ' ', 'g'))
where resident_name is distinct from
  trim(regexp_replace(resident_name, '\s+', ' ', 'g'));

-- Keep the earliest RSVP per case-insensitive full name; drop later duplicates.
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

-- Prevent future duplicate resident full names (case-insensitive).
create unique index if not exists rsvps_resident_name_lower_uidx
  on rsvps (lower(resident_name));
