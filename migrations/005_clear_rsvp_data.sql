-- One-time wipe of stored RSVP responses and rate-limit counters.
delete from rsvps;
delete from rate_limits;
