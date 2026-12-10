'use server'

import { revalidatePath } from 'next/cache'
import { createServiceClient } from '@/lib/supabase'
import type { MusicianAvailability } from '@/types/musicians'
import { INVITE_SLOT_SELECT, buildInviteEmailForSlot } from '@/lib/musician-invite-email'

function paths(eventId: string) {
  revalidatePath(`/admin/events/${eventId}/musicians`)
  revalidatePath('/admin/events')
}

// Apply a band template to an event — adds slots not already present
export async function applyTemplateToEvent(eventId: string, templateId: string) {
  const supabase = createServiceClient()

  // Get template slots
  const { data: slots } = await supabase
    .from('band_template_slots')
    .select('instrument')
    .eq('template_id', templateId)
    .order('sort_order')

  if (!slots?.length) return

  // Get existing instruments on this event
  const { data: existing } = await supabase
    .from('event_musicians')
    .select('instrument')
    .eq('event_id', eventId)

  const existingInstruments = new Set((existing ?? []).map(r => r.instrument.toLowerCase()))

  const toAdd = slots.filter(s => !existingInstruments.has(s.instrument.toLowerCase()))
  if (!toAdd.length) return

  await supabase.from('event_musicians').insert(
    toAdd.map(s => ({
      event_id: eventId,
      instrument: s.instrument,
      musician_id: null,
      fee: 0,
      additional_costs: 0,
      availability: 'tbc',
    })),
  )

  paths(eventId)
}

// Add a single instrument slot to an event
export async function addEventMusicianSlot(eventId: string, instrument: string) {
  const supabase = createServiceClient()
  await supabase.from('event_musicians').insert({
    event_id: eventId,
    instrument: instrument.trim(),
    musician_id: null,
    fee: 0,
    additional_costs: 0,
    availability: 'tbc',
  })
  paths(eventId)
}

// Assign a musician to a slot (or clear it)
export async function assignMusicianToSlot(
  slotId: string,
  eventId: string,
  musicianId: string | null,
  fee: number,
) {
  const supabase = createServiceClient()
  const update: Record<string, unknown> = { musician_id: musicianId, fee }
  // Reset availability to tbc when musician is removed
  if (!musicianId) update.availability = 'tbc'
  await supabase.from('event_musicians').update(update).eq('id', slotId)
  paths(eventId)
}

// Update availability for a slot (manual admin override — yes/no/tbc only)
export async function updateSlotAvailability(
  slotId: string,
  eventId: string,
  availability: MusicianAvailability,
) {
  const supabase = createServiceClient()
  await supabase.from('event_musicians').update({ availability }).eq('id', slotId)
  paths(eventId)
}

// Update fee / additional costs for a slot
export async function updateSlotFees(
  slotId: string,
  eventId: string,
  fee: number,
  additionalCosts: number,
) {
  const supabase = createServiceClient()
  await supabase
    .from('event_musicians')
    .update({ fee, additional_costs: additionalCosts })
    .eq('id', slotId)
  paths(eventId)
}

// Update deadline hours for a slot
export async function updateSlotDeadline(slotId: string, eventId: string, deadlineHours: number) {
  const supabase = createServiceClient()
  await supabase.from('event_musicians').update({ deadline_hours: deadlineHours }).eq('id', slotId)
  paths(eventId)
}

// Update cascade template for a slot
export async function updateSlotCascadeTemplate(slotId: string, eventId: string, cascadeTemplateId: string | null) {
  const supabase = createServiceClient()
  await supabase.from('event_musicians').update({ cascade_template_id: cascadeTemplateId }).eq('id', slotId)
  paths(eventId)
}

// Update cascade enabled for a slot
export async function updateSlotCascadeEnabled(slotId: string, eventId: string, cascadeEnabled: boolean) {
  const supabase = createServiceClient()
  await supabase.from('event_musicians').update({ cascade_enabled: cascadeEnabled }).eq('id', slotId)
  paths(eventId)
}

// Remove a slot from an event
export async function removeEventMusicianSlot(slotId: string, eventId: string) {
  const supabase = createServiceClient()
  await supabase.from('event_musicians').delete().eq('id', slotId)
  paths(eventId)
}

// Notes for musicians — included in the invite, reminder and confirmation emails
export async function updateMusicianNotes(eventId: string, notes: string) {
  const supabase = createServiceClient()
  const next = notes.trim() ? notes.trim() : null
  // Plain top-level events column: the events-table trigger logs the change
  // to the Activity feed, so no logEventActivity call here (it would duplicate).
  const { error } = await supabase.from('events').update({ musician_notes: next }).eq('id', eventId)
  if (error) return { ok: false, error: error.message }
  paths(eventId)
  revalidatePath(`/admin/events/${eventId}`)
  return { ok: true }
}

// Exactly the invite email Send would produce for this slot right now
// (same builder; only the yes/no link token is a placeholder).
export async function previewInviteEmail(slotId: string) {
  const supabase = createServiceClient()
  const { data: slot } = await supabase.from('event_musicians').select(INVITE_SLOT_SELECT).eq('id', slotId).single()
  if (!slot) return { ok: false as const, error: 'Slot not found' }
  const baseUrl = (process.env.SITE_URL ?? '').replace(/\/$/, '')
  const { html, subject, to } = buildInviteEmailForSlot(slot, { baseUrl, token: 'PREVIEW', sentAt: new Date() })
  return { ok: true as const, html, subject, to }
}
