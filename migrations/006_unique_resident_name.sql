-- Prevent duplicate resident full names (case-insensitive).
create unique index if not exists rsvps_resident_name_lower_uidx
  on rsvps (lower(resident_name));
