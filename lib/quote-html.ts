import type { QuoteRecord, BookingType } from '@/types/quote'
import { BAND_SIZE_LABELS } from '@/lib/lineups'
import { quoteValidityText } from '@/lib/calculations'
import { getQuoteItems, TIME_BANDING_LINES, waitingTimeNote } from '@/lib/quote-items'
import type { QuoteItem } from '@/lib/quote-items'

const BOOKING_TYPE_LABELS: Record<BookingType, string> = {
  background: 'Background',
  dancing_under_40: 'Dancing — fewer than 40 guests',
  dancing_over_40: 'Dancing — more than 40 guests',
  wedding: 'Wedding',
}

function formatSetConfig(cfg: string): string {
  if (cfg === '1x60') return '1×60'
  if (cfg === '3x45') return '3×45 (or 2×60)'
  return cfg.replace('x', '×')
}

const fmt = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`

function renderItemHtml(item: QuoteItem): string {
  return item.text
    + (item.link ? `<a href="${item.link.href}">${item.link.text}</a>` : '')
    + (item.linkSuffix ?? '')
}

type BookingDetailsEvent = {
  arrival_time?: string | null
  finish_time?: string | null
  load_out_time?: string | null
  guests?: number | null
  venue_address?: string | null
  request_details?: {
    band_size_requested?: string | null
    sets_requested?: string | null
    special_requirements?: string | null
    sound_requirements?: string | null
    notes?: string | null
  } | null
} | null

// Generates the full top block for use as {{booking_details}} in templates:
// header (WSE, agent, date, venue) + HR + booking details table + HR
export function generateBookingDetailsHtml(quote: QuoteRecord, event?: BookingDetailsEvent): string {
  const { inputs } = quote
  const rd = event?.request_details
  const HR = `<hr style="border:none;border-top:1px solid #ccc;margin:24px 0;">`
  const td = `padding:4px 8px 4px 0;border-bottom:1px solid #ccc;`
  const tdLabel = `${td}font-weight:500;width:160px;`

  const eventDate = inputs.event_date
    ? new Date(inputs.event_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : null

  // No font-family / font-size here: these blocks are injected into email
  // templates via {{booking_details}} and must inherit the template's own font.
  let html = `<div style="color:#111;line-height:1.6;">`

  // Header
  html += `<p style="margin:0 0 8px;"><strong>Ward Smith Entertainment</strong></p>`
  if (inputs.agent_name || inputs.agency_name) {
    const who = inputs.agent_name && inputs.agency_name
      ? `${inputs.agent_name} at ${inputs.agency_name}`
      : inputs.agent_name ?? inputs.agency_name
    html += `<p style="margin:0 0 8px;">For <strong>${who}</strong></p>`
  }
  if (eventDate)         html += `<p style="margin:0 0 8px;">Date: ${eventDate}</p>`
  if (inputs.venue_name) html += `<p style="margin:0 0 8px;">Venue: ${inputs.venue_name}</p>`

  // Booking details table
  html += HR
  html += `<p style="margin:0 0 8px;font-weight:bold;">Booking details</p>`
  html += `<table style="width:100%;border-collapse:collapse;margin:8px 0 0;"><tbody>`

  if (inputs.client_provides_pa)
    html += `<tr><td style="${tdLabel}">PA</td><td style="${td}">Client providing PA</td></tr>`
  if (inputs.location)
    html += `<tr><td style="${tdLabel}">Location</td><td style="${td}">${inputs.location}</td></tr>`
  if (event?.venue_address)
    html += `<tr><td style="${tdLabel}">Address</td><td style="${td}">${event.venue_address}</td></tr>`
  if (event?.guests)
    html += `<tr><td style="${tdLabel}">Guests</td><td style="${td}">${event.guests}</td></tr>`
  if (event?.arrival_time ?? inputs.arrival_time)
    html += `<tr><td style="${tdLabel}">Arrival</td><td style="${td}">${event?.arrival_time ?? inputs.arrival_time}</td></tr>`
  if (inputs.start_time)
    html += `<tr><td style="${tdLabel}">Start time</td><td style="${td}">${inputs.start_time}</td></tr>`
  if (event?.finish_time ?? inputs.finish_time)
    html += `<tr><td style="${tdLabel}">Finish time</td><td style="${td}">${event?.finish_time ?? inputs.finish_time}</td></tr>`
  if (event?.load_out_time ?? inputs.load_out_time)
    html += `<tr><td style="${tdLabel}">Load out</td><td style="${td}">${event?.load_out_time ?? inputs.load_out_time}</td></tr>`
  if (inputs.band_size_requested ?? rd?.band_size_requested)
    html += `<tr><td style="${tdLabel}">Band size</td><td style="${td}">${inputs.band_size_requested ?? rd?.band_size_requested}</td></tr>`
  if (inputs.sets_requested ?? rd?.sets_requested)
    html += `<tr><td style="${tdLabel}">Sets</td><td style="${td}">${inputs.sets_requested ?? rd?.sets_requested}</td></tr>`
  if (rd?.sound_requirements)
    html += `<tr><td style="${tdLabel}">Sound</td><td style="${td}">${rd.sound_requirements}</td></tr>`
  if (rd?.special_requirements)
    html += `<tr><td style="${tdLabel}">Requirements</td><td style="${td}">${rd.special_requirements}</td></tr>`
  if (rd?.notes)
    html += `<tr><td style="${tdLabel}">Notes</td><td style="${td}">${rd.notes}</td></tr>`

  html += `</tbody></table>`
  html += HR
  html += `</div>`
  return html
}

const STANDARD_OVER_HOURS: Record<string, string> = {
  '1x60': 'up to 3 hours',
  '2x45': 'up to 3 hours',
  '3x45': 'up to 4 hours',
  '4x45': 'up to 6 hours',
  '5x45': 'up to 8 hours',
}

// Generates the quote body as an HTML string — same content as /quote/[id]/text
export function generateQuoteHtml(quote: QuoteRecord): string {
  const { inputs, calculated } = quote

  const isInternational = inputs.travel_type === 'international'

  const options = calculated.price_options ?? []
  const bookingTypes = (inputs.booking_types?.length
    ? inputs.booking_types
    : (inputs.booking_type ? [inputs.booking_type] : [])) as BookingType[]
  const hasMultipleTypes = bookingTypes.length > 1

  const HR = `<hr style="border:none;border-top:1px solid #ccc;margin:24px 0;">`

  const buildPriceTable = (btOptions: typeof options, useStandard: boolean) => {
    const sizes = Array.from(new Set(btOptions.map(o => o.band_size)))
    let t = `<table style="width:100%;border-collapse:collapse;margin:12px 0 16px;">`
    t += `<thead><tr>`
    t += `<th style="text-align:left;border-bottom:1px solid #000;padding:4px 8px 4px 0;font-weight:bold;">Line-up</th>`
    t += `<th style="text-align:left;border-bottom:1px solid #000;padding:4px 8px 4px 0;font-weight:bold;">Sets</th>`
    t += `<th style="text-align:right;border-bottom:1px solid #000;padding:4px 8px 4px 0;font-weight:bold;">Total</th>`
    t += `</tr></thead><tbody>`
    for (const size of sizes) {
      const sizeOpts = btOptions.filter(o => o.band_size === size)
      sizeOpts.forEach((opt, i) => {
        const setsLabel = useStandard
          ? `${formatSetConfig(opt.set_config)} over ${STANDARD_OVER_HOURS[opt.set_config] ?? ''}`
          : formatSetConfig(opt.set_config)
        const price = useStandard ? (opt.standard_total_price ?? opt.total_price) : opt.total_price
        t += `<tr>`
        t += `<td style="padding:4px 8px 4px 0;border-bottom:1px solid #ccc;vertical-align:top;">${i === 0 ? `${BAND_SIZE_LABELS[size] ?? size} (${opt.line_up}${opt.has_extended_pa_engineer ? ' + Sound engineer' : ''})` : ''}</td>`
        t += `<td style="padding:4px 8px 4px 0;border-bottom:1px solid #ccc;vertical-align:top;">${setsLabel}</td>`
        t += `<td style="padding:4px 0;border-bottom:1px solid #ccc;vertical-align:top;text-align:right;white-space:nowrap;"><strong>${fmt(price)}</strong></td>`
        t += `</tr>`
      })
    }
    t += `</tbody></table>`
    return t
  }

  // No font-family / font-size here: this block is injected into email
  // templates via {{quote}} and must inherit the template's own font.
  let html = `<div style="color:#111;line-height:1.6;">`

  for (let index = 0; index < bookingTypes.length; index++) {
    const bt = bookingTypes[index]
    const btOptions = options.filter(o => (o.booking_type ?? 'background') === bt)
    if (btOptions.length === 0) continue

    const paEngineerRate = quote.settings_snapshot?.pa_sound_engineer_rate ?? 0
    const { inclusions, requirements } = getQuoteItems(inputs, bt, bookingTypes, btOptions, paEngineerRate)
    const addonInclusions = (inputs.selected_add_ons ?? []).filter(a => a.inclusion_text)
    const addonRequirements = (inputs.selected_add_ons ?? []).filter(a => a.requirement_text)
    const showDual = !!inputs.give_custom_and_standard
      && (btOptions.some(o => (o.waiting_cost ?? 0) > 0) || (calculated.waiting_time_cost ?? 0) > 0)

    if (hasMultipleTypes && index > 0) html += HR
    if (hasMultipleTypes && bt !== 'background') {
      html += `<p style="margin:0 0 16px;font-weight:bold;">${BOOKING_TYPE_LABELS[bt] ?? bt}</p>`
    }

    // Price table(s)
    if (showDual) {
      html += `<p style="margin:0 0 4px;font-weight:bold;">Based on your timings</p>`
      html += buildPriceTable(btOptions, false)
      html += `<p style="margin:16px 0 4px;font-weight:bold;">Standard packages</p>`
      html += buildPriceTable(btOptions, true)
    } else {
      html += buildPriceTable(btOptions, false)
    }

    if (bt === 'background' && inputs.show_time_banding_with_prices) {
      html += `<p style="margin:0 0 16px;color:#555;">${TIME_BANDING_LINES.join('<br>')}</p>`
    }

    html += `<p style="margin:0 0 8px;font-weight:bold;">What's included</p>`
    html += `<ul style="margin:0 0 16px;padding-left:0;list-style:none;">`
    inclusions.filter(i => i.show).forEach(item => { html += `<li style="margin-bottom:4px;">– ${renderItemHtml(item)}</li>` })
    addonInclusions.forEach(addon => { html += `<li style="margin-bottom:4px;">– ${addon.inclusion_text}</li>` })
    html += `</ul>`

    html += `<p style="margin:0 0 8px;font-weight:bold;">Requirements</p>`
    html += `<ul style="margin:0 0 16px;padding-left:0;list-style:none;">`
    requirements.filter(r => r.show).forEach(item => { html += `<li style="margin-bottom:4px;">– ${renderItemHtml(item)}</li>` })
    addonRequirements.forEach(addon => { html += `<li style="margin-bottom:4px;">– ${addon.requirement_text}</li>` })
    html += `</ul>`

    const waitingNote = waitingTimeNote(btOptions, calculated)
    if (waitingNote) {
      html += `<p style="margin:0 0 8px;font-weight:bold;">Good to know</p>`
      html += `<ul style="margin:0 0 16px;padding-left:0;list-style:none;">`
      html += `<li style="margin-bottom:4px;">– ${waitingNote}</li>`
      html += `</ul>`
    }
  }

  html += HR
  html += `<p style="margin:0 0 8px;">If you need any changes or additional requests, just drop us an email so we can make arrangements to accommodate them. Any changes needed during checking-off or contracts stages must be agreed by email first. ${quoteValidityText(inputs.event_date, isInternational)}</p>`
  html += `</div>`

  return html
}
