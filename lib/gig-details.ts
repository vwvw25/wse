// The gig details shown in the grey box of the musician booking-request email
// (app/api/musicians/send-availability) and in the copyable "Gig details summary"
// under the event Musicians tab. One list so the two never drift apart.

export interface GigDetailsInput {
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
  food: 'yes' | 'no' | 'tbc' | null
  /** Omit to leave the "Your role" row out (e.g. a summary sent to several musicians). */
  role?: string | null
  /** Omit to leave the "Fee" row out. */
  fee?: number | null
}

export interface GigDetailRow {
  label: string
  value: string
  strong?: boolean
}

export function formatGigDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

function formatTime(t: string | null) {
  return t ?? '—'
}

export function buildGigDetailRows(g: GigDetailsInput): GigDetailRow[] {
  const rows: (GigDetailRow | null)[] = [
    { label: 'Date', value: formatGigDate(g.eventDate) },
    g.venueName ? { label: 'Venue', value: `${g.venueName}${g.location ? `, ${g.location}` : ''}` } : null,
    g.venueAddress ? { label: 'Address', value: g.venueAddress } : null,
    { label: 'Arrival', value: formatTime(g.arrivalTime) },
    { label: 'Start / Finish', value: `${formatTime(g.startTime)} – ${formatTime(g.finishTime)}` },
    g.band ? { label: 'Band', value: g.band } : null,
    g.lineup ? { label: 'Line-up', value: g.lineup } : null,
    g.sets ? { label: 'Sets', value: g.sets } : null,
    { label: 'Food', value: g.food === 'yes' ? 'Yes' : g.food === 'no' ? 'No' : 'TBC' },
    g.role !== undefined ? { label: 'Your role', value: g.role ?? '—', strong: true } : null,
    g.fee !== undefined ? { label: 'Fee', value: g.fee != null ? `£${g.fee.toFixed(2)}` : '—', strong: true } : null,
  ]
  return rows.filter((r): r is GigDetailRow => r !== null)
}

/** Plain text for pasting into WhatsApp (*bold* labels). */
export function gigDetailsText(rows: GigDetailRow[]): string {
  return rows.map(r => `*${r.label}:* ${r.value}`).join('\n')
}
