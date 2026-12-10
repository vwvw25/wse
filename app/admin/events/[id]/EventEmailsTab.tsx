'use client'

import React, { useState } from 'react'
import EmailViewerModal from '@/app/admin/components/EmailViewerModal'

// Every email the system has sent about this event (email_logs.event_id),
// with the exact HTML that went out.

export interface EventEmailLog {
  id: string
  created_at: string
  type: string
  recipient_email: string
  recipient_name: string | null
  subject: string
  status: string
  error_message: string | null
  html: string | null
}

const TYPE_LABELS: Record<string, string> = {
  availability: 'Musician invite',
  availability_reminder: 'Invite reminder',
  confirmation: 'Musician confirmation',
  admin_notification: 'Admin notification',
  invoice: 'Invoice',
  musician_payment_reminder: 'Payment reminder',
}

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  pending:   { bg: 'var(--pill-uninvoiced-bg)', color: 'var(--pill-uninvoiced-text)' },
  sent:      { bg: 'var(--pill-enquiry-bg)',    color: 'var(--pill-enquiry-text)' },
  delivered: { bg: 'var(--pill-stc-bg)',        color: 'var(--pill-stc-text)' },
  failed:    { bg: 'var(--pill-cancelled-bg)',  color: 'var(--pill-cancelled-text)' },
  bounced:   { bg: 'var(--pill-cancelled-bg)',  color: 'var(--pill-cancelled-text)' },
  complained:{ bg: 'var(--pill-outstanding-bg)',color: 'var(--pill-outstanding-text)' },
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function EventEmailsTab({ logs }: { logs: EventEmailLog[] }) {
  const [open, setOpen] = useState<EventEmailLog | null>(null)

  return (
    <div style={{ maxWidth: 900 }}>
      <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 16px' }}>
        Every email sent about this event. Click one to see exactly what was sent.
        Confirmation, notification and invoice emails sent before this tab existed aren&apos;t linked to events, so they only appear in the global <a href="/admin/email-logs" style={{ color: 'var(--accent)' }}>Email logs</a>.
      </p>
      {logs.length === 0 ? (
        <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13, border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)' }}>
          No emails sent for this event yet.
        </div>
      ) : (
        <div style={{ border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
                {['Sent', 'Type', 'To', 'Subject', 'Status'].map((h, i) => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 12px 8px 0', paddingLeft: i === 0 ? 16 : 0, fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logs.map(log => {
                const sc = STATUS_COLORS[log.status] ?? STATUS_COLORS.pending
                return (
                  <tr
                    key={log.id}
                    onClick={() => log.html && setOpen(log)}
                    style={{ borderBottom: '0.5px solid var(--border)', cursor: log.html ? 'pointer' : 'default' }}
                  >
                    <td style={{ padding: '10px 12px 10px 16px', fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{fmt(log.created_at)}</td>
                    <td style={{ padding: '10px 12px 10px 0', fontSize: 12, color: 'var(--text)', whiteSpace: 'nowrap' }}>{TYPE_LABELS[log.type] ?? log.type.replace(/_/g, ' ')}</td>
                    <td style={{ padding: '10px 12px 10px 0', fontSize: 13, color: 'var(--text)' }}>
                      {log.recipient_name ?? log.recipient_email}
                      {log.recipient_name && <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{log.recipient_email}</div>}
                    </td>
                    <td style={{ padding: '10px 12px 10px 0', fontSize: 13, color: 'var(--text)' }}>
                      {log.subject}
                      {log.html && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--accent)' }}>View →</span>}
                    </td>
                    <td style={{ padding: '10px 12px 10px 0' }}>
                      <span style={{ fontSize: 11, fontWeight: 500, padding: '2px 8px', borderRadius: 10, background: sc.bg, color: sc.color, textTransform: 'capitalize' }}>{log.status}</span>
                      {log.error_message && <div style={{ fontSize: 11, color: '#dc2626', marginTop: 2 }}>{log.error_message}</div>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {open && open.html && (
        <EmailViewerModal
          subject={open.subject}
          to={open.recipient_name ? `${open.recipient_name} <${open.recipient_email}>` : open.recipient_email}
          meta={`${fmt(open.created_at)} · ${TYPE_LABELS[open.type] ?? open.type}`}
          html={open.html}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}
