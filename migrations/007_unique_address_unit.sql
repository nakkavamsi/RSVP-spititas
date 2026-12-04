-- Normalize whitespace/comma spacing so near-identical addresses match.
update rsvps
set address_unit = regexp_replace(
  trim(regexp_replace(regexp_replace(address_unit, '\s+', ' ', 'g'), '\s*,\s*', ', ', 'g')),
  '\.$',
  ''
)
where address_unit is distinct from
  regexp_replace(
    trim(regexp_replace(regexp_replace(address_unit, '\s+', ' ', 'g'), '\s*,\s*', ', ', 'g')),
    '\.$',
    ''
  );

-- Keep the earliest RSVP per case-insensitive address; drop later duplicates.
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

-- Prevent future duplicate addresses (case-insensitive).
create unique index if not exists rsvps_address_unit_lower_uidx
  on rsvps (lower(address_unit));
