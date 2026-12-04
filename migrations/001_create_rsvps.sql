create table if not exists rsvps (
  id bigserial primary key,
  resident_name text not null,
  address_unit text not null,
  email text,
  phone text,
  adults integer not null default 0 check (adults >= 0),
  children integer not null default 0 check (children >= 0),
  staying_for_movie boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  check (email is not null or phone is not null),
  check (adults + children >= 1)
);

create index if not exists rsvps_created_at_idx on rsvps (created_at desc);
