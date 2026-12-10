-- Booking details on the event Information tab: long-form set times and a
-- sound check time ("HH:MM" text, same as arrival_time / start_time).
-- Plain top-level events columns, so the events-table trigger logs edits to Activity.
alter table events add column if not exists set_times text;
alter table events add column if not exists soundcheck_time text;
