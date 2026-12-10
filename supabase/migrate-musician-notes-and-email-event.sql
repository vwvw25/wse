-- 1. Notes for musicians: free text set on the event Musicians tab, included in
--    the invite, reminder and confirmation emails, the availability page and the
--    copyable gig details summary.
alter table events add column if not exists musician_notes text;

-- 2. Link sent emails to their event so the event's Emails tab can list them.
alter table email_logs add column if not exists event_id uuid references events(id) on delete set null;
create index if not exists email_logs_event_id_idx on email_logs(event_id);

-- Backfill: invite and reminder emails can be traced to their event through
-- musician_invites → event_musicians. (Older confirmation, admin-notification
-- and invoice emails have no stored link, so they stay unlinked.)
update email_logs l
set event_id = em.event_id
from musician_invites mi
join event_musicians em on em.id = mi.slot_id
where l.event_id is null
  and (mi.invite_email_log_id = l.id or mi.reminder_email_log_id = l.id);
