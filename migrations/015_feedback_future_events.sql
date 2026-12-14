-- Optional ideas for future neighborhood events. Nullable for older rows.
alter table event_feedback
  add column if not exists future_event_ideas text;
