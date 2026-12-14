-- Allow Didn’t visit / N/A for vendor ratings (null). Movie ratings are already nullable.
alter table event_feedback_vendors
  alter column rating drop not null;

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'event_feedback_vendors_rating_check'
  ) then
    alter table event_feedback_vendors
      drop constraint event_feedback_vendors_rating_check;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'event_feedback_vendors_rating_check'
  ) then
    alter table event_feedback_vendors
      add constraint event_feedback_vendors_rating_check
      check (
        rating is null
        or (rating >= 1 and rating <= 5)
      );
  end if;
end $$;
