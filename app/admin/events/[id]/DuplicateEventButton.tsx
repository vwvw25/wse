'use client'

import { useTransition } from 'react'
import { duplicateEvent } from '../actions'

export default function DuplicateEventButton({ eventId }: { eventId: string }) {
  const [isPending, startTransition] = useTransition()

  function handleClick() {
    if (!confirm('Duplicate this event? The copy starts as an enquiry with the same client, venue and details — quotes, invoices, musicians and contract are not copied.')) return
    startTransition(() => { duplicateEvent(eventId) })
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending}
      style={{
        display: 'inline-block', padding: '8px 18px', fontSize: 13, fontWeight: 500,
        background: 'var(--bg-secondary)', color: 'var(--text)',
        border: '0.5px solid var(--border)', borderRadius: 'var(--radius-sm)',
        cursor: isPending ? 'default' : 'pointer', opacity: isPending ? 0.6 : 1,
        fontFamily: 'inherit',
      }}
    >
      {isPending ? 'Duplicating…' : 'Duplicate'}
    </button>
  )
}
