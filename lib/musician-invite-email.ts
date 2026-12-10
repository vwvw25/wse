// The musician booking-request ("invite") email. Used to send it
// (app/api/musicians/send-availability) and to preview it from the event
// Musicians tab, so the preview is exactly what goes out.

import { musicianFullName, type Musician } from '@/types/musicians'
import { buildGigDetailRows, formatGigDate, musicianNotesEmailHtml } from '@/lib/gig-details'

/** Select for an event_musicians row with everything the invite email needs. */
export const INVITE_SLOT_SELECT = '*, musician:musicians(*), event:events(*, booked_template:band_templates!booked_band_template_id(name))'

export function inviteSubject(eventDate: string | null) {
  return `Event Invite — ${formatGigDate(eventDate)}`
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function buildInviteEmailForSlot(
  slot: any,
  opts: { baseUrl: string; token: string; sentAt: Date },
): { html: string; subject: string; to: string | null; musicianName: string } {
  const musician = slot.musician as Musician | null
  const event = slot.event
  const musicianName = musician ? musicianFullName(musician) : '[musician]'
  const yesUrl = `${opts.baseUrl}/availability/${opts.token}?response=yes`
  const noUrl = `${opts.baseUrl}/availability/${opts.token}?response=no`
  const html = buildInviteEmailHtml({
    musicianName,
    instrument: slot.instrument,
    fee: slot.fee ?? 0,
    eventDate: event.event_date,
    venueName: event.venue_name,
    venueAddress: event.venue_address,
    location: event.location,
    arrivalTime: event.arrival_time,
    startTime: event.start_time,
    finishTime: event.finish_time,
    band: (event.booked_template as { name: string } | null)?.name ?? null,
    lineup: event.booked_lineup ?? null,
    sets: event.booked_sets ?? null,
    food: event.food ?? 'tbc',
    notes: event.musician_notes ?? null,
    deadlineHours: slot.deadline_hours ?? 24,
    sentAt: opts.sentAt,
    yesUrl,
    noUrl,
  })
  return { html, subject: inviteSubject(event.event_date), to: musician?.email ?? null, musicianName }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function deadlineText(sentAt: Date, deadlineHours: number) {
  const deadline = new Date(sentAt.getTime() + deadlineHours * 60 * 60 * 1000)
  return deadline.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function buildInviteEmailHtml({
  musicianName,
  instrument,
  fee,
  eventDate,
  venueName,
  venueAddress,
  location,
  arrivalTime,
  startTime,
  finishTime,
  band,
  lineup,
  sets,
  food,
  notes,
  deadlineHours,
  sentAt,
  yesUrl,
  noUrl,
}: {
  musicianName: string
  instrument: string
  fee: number
  eventDate: string | null
  venueName: string | null
  venueAddress: string | null
  location: string | null
  arrivalTime: string | null
  startTime: string | null
  finishTime: string | null
  band: string | null
  lineup: string | null
  sets: string | null
  food: 'yes' | 'no' | 'tbc'
  notes: string | null
  deadlineHours: number
  sentAt: Date
  yesUrl: string
  noUrl: string
}) {
  const deadlineDt = deadlineText(sentAt, deadlineHours)

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.08);">

    <!-- Header -->
    <div style="background:#111827;padding:24px 32px;">
      <div style="font-size:13px;font-weight:600;color:#9ca3af;letter-spacing:0.08em;text-transform:uppercase;">Ward Smith Entertainment</div>
      <div style="font-size:20px;font-weight:700;color:#fff;margin-top:6px;">Booking request</div>
    </div>

    <!-- Body -->
    <div style="padding:28px 32px;">
      <p style="font-size:14px;color:#374151;margin:0 0 20px;">Hi ${musicianName},</p>
      <p style="font-size:14px;color:#374151;margin:0 0 24px;">
        We'd like to check your availability for the following event. Please confirm by <strong>${deadlineDt}</strong>.
      </p>

      <!-- Event details -->
      <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:20px;margin-bottom:24px;">
        <table style="width:100%;border-collapse:collapse;">
          ${buildGigDetailRows({ eventDate, venueName, venueAddress, location, arrivalTime, startTime, finishTime, band, lineup, sets, food, role: instrument, fee }).map((r, i) => `<tr>
            <td style="padding:5px 0;font-size:12px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.05em;${i === 0 ? 'width:110px;' : ''}">${r.label}</td>
            <td style="padding:5px 0;font-size:13px;color:#111827;${r.strong ? 'font-weight:600;' : ''}">${r.value}</td>
          </tr>`).join('\n          ')}
        </table>
      </div>

      ${musicianNotesEmailHtml(notes)}

      <!-- CTA buttons -->
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="padding-right:8px;">
            <a href="${yesUrl}" style="display:block;text-align:center;padding:12px 0;background:#16a34a;color:#fff;font-size:14px;font-weight:600;border-radius:6px;text-decoration:none;">
              ✓ Yes, I'm available
            </a>
          </td>
          <td style="padding-left:8px;">
            <a href="${noUrl}" style="display:block;text-align:center;padding:12px 0;background:#dc2626;color:#fff;font-size:14px;font-weight:600;border-radius:6px;text-decoration:none;">
              ✗ Not available
            </a>
          </td>
        </tr>
      </table>

      <p style="font-size:12px;color:#9ca3af;margin:20px 0 0;">
        Please respond by ${deadlineDt}. If you have any questions, reply to this email.
      </p>
    </div>
  </div>
</body>
</html>`
}
