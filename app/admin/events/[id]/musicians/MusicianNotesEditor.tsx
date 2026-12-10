'use client'

import React, { useState, useTransition } from 'react'
import { updateMusicianNotes } from './actions'

// events.musician_notes — goes out in the invite, reminder and confirmation
// emails (under the details box) and on the musician's availability page.

export default function MusicianNotesEditor({ eventId, initial }: { eventId: string; initial: string | null }) {
  const [value, setValue] = useState(initial ?? '')
  const [saved, setSaved] = useState(initial ?? '')
  const [error, setError] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)
  const [pending, startTransition] = useTransition()
  const dirty = value.trim() !== saved.trim()

  function handleSave() {
    setError(null)
    startTransition(async () => {
      const res = await updateMusicianNotes(eventId, value)
      if (!res.ok) { setError(res.error ?? 'Failed to save'); return }
      setSaved(value)
      setJustSaved(true)
      setTimeout(() => setJustSaved(false), 2000)
    })
  }

  return (
    <div style={{ marginTop: 32, maxWidth: 560 }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>Notes for musicians</div>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
        Included in every invite, reminder and confirmation email for this gig, and in the summary below. Use Preview on a row to check it.
      </div>
      <textarea
        value={value}
        onChange={e => setValue(e.target.value)}
        rows={4}
        placeholder="e.g. Specific set list for this gig: …"
        style={{
          width: '100%', boxSizing: 'border-box', padding: '8px 10px', fontSize: 13, lineHeight: 1.5,
          background: 'var(--bg-secondary)', color: 'var(--text)', resize: 'vertical',
          border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font)',
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
        <button
          onClick={handleSave}
          disabled={!dirty || pending}
          style={{
            padding: '0 14px', height: 28, fontSize: 12, fontWeight: 500,
            background: dirty ? '#111827' : 'var(--bg-secondary)',
            color: dirty ? '#fff' : 'var(--text-tertiary)',
            border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
            cursor: dirty ? 'pointer' : 'default', fontFamily: 'var(--font)', opacity: pending ? 0.6 : 1,
          }}
        >
          {pending ? 'Saving…' : 'Save notes'}
        </button>
        {justSaved && <span style={{ fontSize: 12, color: '#16a34a' }}>✓ Saved</span>}
        {dirty && !pending && <span style={{ fontSize: 12, color: '#92400e' }}>Unsaved — emails use the saved version</span>}
        {error && <span style={{ fontSize: 12, color: '#dc2626' }}>{error}</span>}
      </div>
    </div>
  )
}
