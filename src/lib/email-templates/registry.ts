import type { ComponentType } from 'react'
import { template as paymentStatusTemplate } from './payment-status'
import { template as withdrawalStatusTemplate } from './withdrawal-status'
import { template as accountCreatedTemplate } from './account-created'
import { template as balanceUpdatedTemplate } from './balance-updated'
import { template as adminActivityTemplate } from './admin-activity'
import { template as chatReplyTemplate } from './chat-reply'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'payment-status': paymentStatusTemplate,
  'withdrawal-status': withdrawalStatusTemplate,
  'account-created': accountCreatedTemplate,
  'balance-updated': balanceUpdatedTemplate,
  'admin-activity': adminActivityTemplate,
  'chat-reply': chatReplyTemplate,
}
