import React from 'react'
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  status?: 'received' | 'approved' | 'rejected'
  amount?: string
  reference?: string
  method?: string
  kindLabel?: string
  reason?: string
}

const copy = {
  received: {
    heading: 'Payment receipt received',
    intro: 'We have received your payment receipt. Our team is reviewing it now.',
    status: 'Pending review',
  },
  approved: {
    heading: 'Payment approved',
    intro: 'Good news — your payment has been verified and approved.',
    status: 'Approved',
  },
  rejected: {
    heading: 'Payment could not be approved',
    intro: 'We reviewed your payment receipt but could not approve it.',
    status: 'Rejected',
  },
} as const

const Email = ({ name, status = 'received', amount, reference, method, kindLabel, reason }: Props) => {
  const c = copy[status] ?? copy.received
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{c.heading} — Nexora Earnings</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={badge}>
            <Text style={badgeText}>NEXORA EARNINGS</Text>
          </Section>
          <Heading style={h1}>{c.heading}</Heading>
          <Text style={text}>{name ? `Hi ${name},` : 'Hi there,'}</Text>
          <Text style={text}>{c.intro}</Text>
          <Section style={card}>
            {kindLabel ? <Text style={row}><b>Type:</b> {kindLabel}</Text> : null}
            {amount ? <Text style={row}><b>Amount:</b> {amount}</Text> : null}
            {method ? <Text style={row}><b>Payment method:</b> {method}</Text> : null}
            {reference ? <Text style={row}><b>Reference:</b> {reference}</Text> : null}
            <Text style={row}><b>Status:</b> {c.status}</Text>
          </Section>
          {reason ? <Text style={text}><b>Reason:</b> {reason}</Text> : null}
          <Hr style={hr} />
          <Text style={muted}>You are receiving this because this activity happened on your Nexora Earnings account.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => {
    const s = (data?.['status'] as Props['status']) ?? 'received'
    if (s === 'approved') return 'Your Nexora payment was approved'
    if (s === 'rejected') return 'Your Nexora payment was not approved'
    return 'We received your Nexora payment receipt'
  },
  displayName: 'Payment status update',
  previewData: {
    name: 'John',
    status: 'received',
    amount: '₦6,200',
    reference: 'NX-48213A',
    method: 'Nigerian Bank Transfer',
    kindLabel: 'Nexora Code payment',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif' }
const container = { padding: '28px 24px', maxWidth: '560px' }
const badge = { marginBottom: '18px' }
const badgeText = { color: '#1d4ed8', fontSize: '12px', letterSpacing: '2px', fontWeight: 700, margin: '0' }
const h1 = { color: '#0b1220', fontSize: '24px', margin: '0 0 12px' }
const text = { color: '#26303f', fontSize: '15px', lineHeight: '24px' }
const card = { backgroundColor: '#f4f7ff', borderRadius: '12px', padding: '14px 18px', margin: '18px 0' }
const row = { color: '#0b1220', fontSize: '14px', margin: '6px 0' }
const hr = { borderColor: '#e6ebf5', margin: '22px 0' }
const muted = { color: '#7a869a', fontSize: '12px', lineHeight: '18px' }
