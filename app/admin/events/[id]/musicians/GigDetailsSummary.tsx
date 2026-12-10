'use client'

import React, { useState } from 'react'
import type { EventMusician } from '@/types/musicians'
import { buildGigDetailRows, gigDetailsTextWithNotes, cleanNotes, type GigDetailsInput } from '@/lib/gig-details'

// The booking-request email's grey box, minus "Your role", laid out for copying
// into a WhatsApp message before a formal booking request goes out.

export default function GigDetailsSummary({
  details,
  notes,
  slots,
}: {
  details: Omit<GigDetailsInput, 'role' | 'fee'>
  notes: string | null
  slots: EventMusician[]
}) {
  // Fee is per slot, so let the fee row follow whichever slot it's being sent for.
  const [slotId, setSlotId] = useState<string>(slots[0]?.id ?? '')
  const [copied, setCopied] = useState(false)

  const distinctFees = new Set(slots.map(s => s.fee))
  const selected = slots.find(s => s.id === slotId) ?? slots[0] ?? null
  const rows = buildGigDetailRows({ ...details, fee: selected ? selected.fee : null })

  async function handleCopy() {
    await navigator.clipboard.writeText(gigDetailsTextWithNotes(rows, notes))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div style={{ marginTop: 32, maxWidth: 560 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10, flexWrap: 'wrap' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>Gig details summary</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {distinctFees.size > 1 && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
              Fee for
              <select
                value={selected?.id ?? ''}
                onChange={e => setSlotId(e.target.value)}
                style={{
                  height: 28, padding: '0 6px', fontSize: 12, fontFamily: 'var(--font)',
                  background: 'var(--bg-secondary)', color: 'var(--text)',
                  border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
                }}
              >
                {slots.map(s => (
                  <option key={s.id} value={s.id}>{s.instrument} — £{s.fee.toFixed(2)}</option>
                ))}
              </select>
            </label>
          )}
          <button
            onClick={handleCopy}
            style={{
              padding: '0 14px', height: 28, fontSize: 12, fontWeight: 500,
              background: copied ? '#f0fdf4' : 'var(--bg-secondary)',
              color: copied ? '#16a34a' : 'var(--text)',
              border: `0.5px solid ${copied ? '#bbf7d0' : 'var(--border)'}`,
              borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontFamily: 'var(--font)',
            }}
          >
            {copied ? '✓ Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <div style={{
        background: 'var(--bg-secondary)', border: '0.5px solid var(--border)',
        borderRadius: 'var(--radius-lg)', padding: '14px 18px',
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {rows.map(r => (
              <tr key={r.label}>
                <td style={{ padding: '4px 0', width: 120, fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', verticalAlign: 'top' }}>
                  {r.label}
                </td>
                <td style={{ padding: '4px 0', fontSize: 13, color: 'var(--text)', fontWeight: r.strong ? 600 : 400 }}>
                  {r.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {cleanNotes(notes) && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '0.5px solid var(--border)' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Notes</div>
            <div style={{ fontSize: 13, color: 'var(--text)', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{cleanNotes(notes)}</div>
          </div>
        )}
      </div>
    </div>
  )
}
