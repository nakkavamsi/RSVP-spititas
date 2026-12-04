-- Support efficient TTL cleanup of expired rate-limit windows.
create index if not exists rate_limits_window_started_at_idx
  on rate_limits (window_started_at);
