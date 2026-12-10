import { Resend } from 'resend'
import { createServiceClient } from './supabase'

// Lazy-init so the Resend constructor isn't called at module evaluation time
// (Next.js static page collection runs without env vars)
function getResend() {
  return new Resend(process.env.RESEND_API_KEY)
}

export const FROM_ADDRESS = 'Ward Smith Entertainment <noreply@wardsmithmusic.co.uk>'

export type EmailType =
  | 'availability'
  | 'availability_reminder'
  | 'confirmation'
  | 'onboarding'
  | 'onboarding_reminder'
  | 'invoice'
  | 'musician_payment_reminder'
  | 'admin_notification'

export async function sendEmail({
  type,
  to,
  recipientName,
  subject,
  html,
  from = FROM_ADDRESS,
  eventId,
}: {
  type: EmailType
  to: string
  recipientName?: string
  subject: string
  html: string
  from?: string
  /** The event this email is about — lists it on that event's Emails tab. */
  eventId?: string | null
}): Promise<{ ok: boolean; emailLogId: string }> {
  const supabase = createServiceClient()

  // Write pending row before attempting send, storing html for later viewing
  const logRow = await insertEmailLog({
    type,
    recipient_email: to,
    recipient_name: recipientName ?? null,
    subject,
    status: 'pending',
    html,
  }, eventId)

  const emailLogId = logRow?.id ?? ''

  try {
    const { data: monRow } = await supabase
      .from('monitoring_settings')
      .select('reply_to_email')
      .eq('id', 1)
      .single()
    const replyTo = monRow?.reply_to_email ?? undefined

    const result = await getResend().emails.send({ from, to, subject, html, ...(replyTo ? { reply_to: replyTo } : {}) })
    const resendId = (result.data as { id?: string } | null)?.id ?? null

    await supabase
      .from('email_logs')
      .update({ status: 'sent', resend_id: resendId, updated_at: new Date().toISOString() })
      .eq('id', emailLogId)

    return { ok: true, emailLogId }
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)

    await supabase
      .from('email_logs')
      .update({ status: 'failed', error_message: errorMessage, updated_at: new Date().toISOString() })
      .eq('id', emailLogId)

    return { ok: false, emailLogId }
  }
}

/**
 * Insert an email_logs row, tagged with its event when there is one. If the
 * event_id column isn't there yet (migration not run), log without it rather
 * than lose the record of the email.
 */
export async function insertEmailLog(
  row: Record<string, unknown>,
  eventId?: string | null,
): Promise<{ id: string } | null> {
  const supabase = createServiceClient()
  if (eventId) {
    const { data, error } = await supabase.from('email_logs').insert({ ...row, event_id: eventId }).select('id').single()
    if (!error) return data
    console.error('email_logs insert with event_id failed, retrying without:', error.message)
  }
  const { data } = await supabase.from('email_logs').insert(row).select('id').single()
  return data
}
