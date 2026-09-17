// Server-only: sends account status emails to the member's registered email
// address and records every attempt in the email_notifications log.
import { sendTemplateEmail } from './email-templates/send-email'

type AnyClient = any

interface NotifyArgs {
  userId: string
  templateName: 'payment-status' | 'withdrawal-status'
  notificationType: string
  relatedType: 'payment' | 'withdrawal'
  relatedId: string
  templateData: Record<string, unknown>
}

export const naira = (value: number | string) =>
  `₦${Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`

/**
 * Best-effort notification: never throws, so a mail failure can never block or
 * roll back a payment/withdrawal action. Failures are logged for the admin.
 */
export async function notifyMemberByEmail(args: NotifyArgs): Promise<void> {
  const { supabaseAdmin: rawAdmin } = await import('@/integrations/supabase/client.server')
  const supabaseAdmin = rawAdmin as AnyClient

  let email = ''
  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(args.userId)
    email = data?.user?.email ?? ''
  } catch {
    email = ''
  }

  const logRow = {
    user_id: args.userId,
    email: email || 'unknown',
    notification_type: args.notificationType,
    related_type: args.relatedType,
    related_id: args.relatedId,
  }

  if (!email) {
    await supabaseAdmin
      .from('email_notifications')
      .insert({ ...logRow, status: 'failed', error_message: 'No registered email address on the account' })
    return
  }

  try {
    const result = await sendTemplateEmail(args.templateName, email, {
      templateData: args.templateData,
      idempotencyKey: `${args.templateName}-${args.notificationType}-${args.relatedId}`,
    })
    await supabaseAdmin.from('email_notifications').insert({
      ...logRow,
      status: result.sent ? 'sent' : 'suppressed',
      error_message: result.sent ? null : 'Recipient is suppressed (bounced, complained or unsubscribed)',
    })
  } catch (error) {
    await supabaseAdmin.from('email_notifications').insert({
      ...logRow,
      status: 'failed',
      error_message: error instanceof Error ? error.message : String(error),
    })
  }
}
