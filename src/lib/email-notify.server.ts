// Server-only: sends account status emails to the member's registered email
// address, admin activity alerts, and records every attempt in the
// email_notifications log.
import { sendTemplateEmail } from './email-templates/send-email'

type AnyClient = any

const SITE_URL = 'https://earnwithnexora.app'

interface NotifyArgs {
  userId: string
  templateName: 'payment-status' | 'withdrawal-status' | 'account-created' | 'balance-updated' | 'chat-reply'
  notificationType: string
  relatedType: 'payment' | 'withdrawal' | 'account' | 'balance'
  relatedId: string
  templateData: Record<string, unknown>
}

export const naira = (value: number | string) =>
  `₦${Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`

async function admin(): Promise<AnyClient> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
  return supabaseAdmin as AnyClient
}

export async function registeredEmail(userId: string): Promise<string> {
  try {
    const supabaseAdmin = await admin()
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId)
    return data?.user?.email ?? ''
  } catch {
    return ''
  }
}

/** True when this exact event has already been emailed successfully. */
async function alreadySent(supabaseAdmin: AnyClient, notificationType: string, relatedId: string, email: string) {
  const { data } = await supabaseAdmin
    .from('email_notifications')
    .select('id')
    .eq('notification_type', notificationType)
    .eq('related_id', relatedId)
    .eq('email', email)
    .eq('status', 'sent')
    .maybeSingle()
  return Boolean(data)
}

/**
 * Best-effort notification: never throws, so a mail failure can never block or
 * roll back a payment/withdrawal action. Failures are logged for the admin.
 */
export async function notifyMemberByEmail(args: NotifyArgs): Promise<void> {
  const supabaseAdmin = await admin()
  const email = await registeredEmail(args.userId)

  const logRow = {
    user_id: args.userId,
    email: email || 'unknown',
    notification_type: args.notificationType,
    related_type: args.relatedType,
    related_id: args.relatedId,
    audience: 'member',
  }

  if (!email) {
    await supabaseAdmin
      .from('email_notifications')
      .insert({ ...logRow, status: 'failed', error_message: 'No registered email address on the account' })
    return
  }

  // Duplicate protection: the same event never emails the same address twice.
  if (await alreadySent(supabaseAdmin, args.notificationType, args.relatedId, email)) return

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

interface AdminAlertArgs {
  /** Settings toggle key, e.g. admin_email_new_withdrawal. */
  toggleKey:
    | 'admin_email_new_registration'
    | 'admin_email_new_upload'
    | 'admin_email_new_payment'
    | 'admin_email_new_withdrawal'
    | 'admin_email_other_activity'
    | 'admin_email_live_chat'
  notificationType: string
  relatedType: 'payment' | 'withdrawal' | 'account' | 'balance'
  relatedId: string
  userId?: string
  subject: string
  heading: string
  intro: string
  uploadType?: string
  method?: string
  memberId?: string
  amount?: string
  requestId?: string
  status?: string
  reviewPath?: string
  reviewLabel?: string
}

function settingValue(rows: { key: string; value: unknown }[] | null | undefined, key: string) {
  const row = (rows ?? []).find((item) => item.key === key)
  if (!row) return ''
  return typeof row.value === 'string' ? row.value : JSON.stringify(row.value ?? '')
}

/**
 * Emails the admin address configured in backend settings. Never throws and
 * never sends when the matching notification type is switched off.
 */
export async function notifyAdminByEmail(args: AdminAlertArgs): Promise<void> {
  const supabaseAdmin = await admin()
  const { data: settings } = await supabaseAdmin
    .from('settings')
    .select('key, value')
    .in('key', ['admin_notification_email', args.toggleKey, 'site_url'])

  const adminEmail = settingValue(settings, 'admin_notification_email').replace(/^"|"$/g, '').trim()
  const enabled = settingValue(settings, args.toggleKey) !== 'false'
  if (!adminEmail || !adminEmail.includes('@') || !enabled) return

  const siteUrl = (settingValue(settings, 'site_url').replace(/^"|"$/g, '').trim() || SITE_URL).replace(/\/$/, '')

  const logRow = {
    user_id: args.userId ?? null,
    email: adminEmail,
    notification_type: args.notificationType,
    related_type: args.relatedType,
    related_id: args.relatedId,
    audience: 'admin',
  }

  if (await alreadySent(supabaseAdmin, args.notificationType, args.relatedId, adminEmail)) return

  let memberName = ''
  let memberEmail = ''
  if (args.userId) {
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('first_name, last_name')
      .eq('id', args.userId)
      .maybeSingle()
    memberName = `${profile?.first_name ?? ''} ${profile?.last_name ?? ''}`.trim()
    memberEmail = await registeredEmail(args.userId)
  }

  try {
    const result = await sendTemplateEmail('admin-activity', adminEmail, {
      templateData: {
        subject: args.subject,
        heading: args.heading,
        intro: args.intro,
        userName: memberName || 'A member',
        userEmail: memberEmail,
        userId: args.memberId ?? args.userId,
        uploadType: args.uploadType,
        method: args.method,
        amount: args.amount,
        requestId: args.requestId,
        date: new Date().toLocaleString('en-NG', { timeZone: 'Africa/Lagos' }),
        status: args.status ?? 'Awaiting Review',
        reviewUrl: args.reviewPath ? `${siteUrl}${args.reviewPath}` : `${siteUrl}/admin/dashboard`,
        reviewLabel: args.reviewLabel ?? 'Open the Admin Panel',
      },
      idempotencyKey: `admin-${args.notificationType}-${args.relatedId}`,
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
