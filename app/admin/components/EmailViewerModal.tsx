'use client'

import React from 'react'

// Shows an email's stored HTML in an isolated iframe. Used for previewing the
// musician invite before sending, and for viewing sent emails on an event's
// Emails tab.

export default function EmailViewerModal({
  subject,
  to,
  meta,
  banner,
  html,
  onClose,
}: {
  subject: string
  to: string | null
  meta?: string
  /** e.g. "Preview — not sent". */
  banner?: string
  html: string
  onClose: () => void
}) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
        zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 24,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg)', borderRadius: 'var(--radius-lg)',
          border: '0.5px solid var(--border)', boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
          width: '100%', maxWidth: 680, maxHeight: '90vh',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}
      >
        {banner && (
          <div style={{ padding: '8px 20px', background: '#fffbeb', borderBottom: '0.5px solid #fde68a', fontSize: 12, fontWeight: 500, color: '#92400e' }}>
            {banner}
          </div>
        )}
        <div style={{
          padding: '14px 20px', borderBottom: '0.5px solid var(--border)',
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
        }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', marginBottom: 3 }}>{subject}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              To: {to ?? '— (no email address)'}
              {meta && <><span style={{ margin: '0 8px', opacity: 0.4 }}>·</span>{meta}</>}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-secondary)', lineHeight: 1, padding: 0, flexShrink: 0 }}
          >
            ✕
          </button>
        </div>
        <iframe
          srcDoc={html}
          sandbox="allow-popups"
          style={{ flex: 1, border: 'none', minHeight: 480 }}
          title="Email"
        />
      </div>
    </div>
  )
}
