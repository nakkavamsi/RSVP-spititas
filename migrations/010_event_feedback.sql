-- Public event feedback: editable vendors + anonymous responses.
create table if not exists feedback_vendors (
  id serial primary key,
  name text not null,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists feedback_vendors_name_unique
  on feedback_vendors (lower(name));

create table if not exists event_feedback (
  id serial primary key,
  overall_rating integer not null
    check (overall_rating >= 1 and overall_rating <= 5),
  committee_rating integer not null
    check (committee_rating >= 1 and committee_rating <= 5),
  committee_comment text,
  general_comments text,
  created_at timestamptz not null default now()
);

create table if not exists event_feedback_vendors (
  id serial primary key,
  feedback_id integer not null references event_feedback (id) on delete cascade,
  vendor_id integer references feedback_vendors (id) on delete set null,
  vendor_name text not null,
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text
);

create index if not exists event_feedback_created_at_idx
  on event_feedback (created_at desc);

create index if not exists event_feedback_vendors_feedback_id_idx
  on event_feedback_vendors (feedback_id);

create index if not exists event_feedback_vendors_vendor_id_idx
  on event_feedback_vendors (vendor_id);

-- Seed neighborhood food vendors already named on the RSVP form.
insert into feedback_vendors (name, sort_order, active)
select v.name, v.sort_order, true
from (
  values
    ('Bharath Drive In (Indian meals)', 10),
    ('Cheddr Wheels (Quesadillas)', 20),
    ('PANKEBITES (Hot dogs & treats)', 30),
    ('Dolce Grano (Coffee / hot chocolate)', 40)
) as v(name, sort_order)
where not exists (
  select 1 from feedback_vendors existing
  where lower(existing.name) = lower(v.name)
);
