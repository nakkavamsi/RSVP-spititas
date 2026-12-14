-- Outdoor movie feedback (The Polar Express). Nullable for older rows.
alter table event_feedback
  add column if not exists movie_rating integer;

alter table event_feedback
  add column if not exists movie_comment text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'event_feedback_movie_rating_check'
  ) then
    alter table event_feedback
      add constraint event_feedback_movie_rating_check
      check (
        movie_rating is null
        or (movie_rating >= 1 and movie_rating <= 5)
      );
  end if;
end $$;
