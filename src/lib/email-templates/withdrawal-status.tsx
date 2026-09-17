import React from 'react'
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  status?: 'submitted' | 'under_review' | 'approved' | 'rejected'
  amount?: string
  reference?: string
  bankName?: string
  note?: string
}

const copy = {
  submitted: {
    heading: 'Withdrawal request received',
    intro: 'Your withdrawal request has been received and is now awaiting review.',
    status: 'Pending',
  },
  under_review: {
    heading: 'Withdrawal under review',
    intro: 'Your withdrawal request is currently being reviewed by our team.',
    status: 'Under review',
  },
  approved: {
    heading: 'Withdrawal approved',
    intro: 'Your withdrawal has been approved and is being processed to your bank account.',
    status: 'Approved',
  },
  rejected: {
    heading: 'Withdrawal not approved',
    intro: 'Your withdrawal request was not approved. The amount has been returned to your balance.',
    status: 'Rejected',
  },
} as const

const Email = ({ name, status = 'submitted', amount, reference, bankName, note }: Props) => {
  const c = copy[status] ?? copy.submitted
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
            {amount ? <Text style={row}><b>Amount:</b> {amount}</Text> : null}
            {bankName ? <Text style={row}><b>Bank:</b> {bankName}</Text> : null}
            {reference ? <Text style={row}><b>Reference:</b> {reference}</Text> : null}
            <Text style={row}><b>Status:</b> {c.status}</Text>
          </Section>
          {note ? <Text style={text}><b>Note:</b> {note}</Text> : null}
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
    const s = (data?.['status'] as Props['status']) ?? 'submitted'
    if (s === 'approved') return 'Your Nexora withdrawal was approved'
    if (s === 'rejected') return 'Your Nexora withdrawal was not approved'
    if (s === 'under_review') return 'Your Nexora withdrawal is under review'
    return 'We received your Nexora withdrawal request'
  },
  displayName: 'Withdrawal status update',
  previewData: {
    name: 'John',
    status: 'submitted',
    amount: '₦25,000',
    reference: 'WD-9A21BC',
    bankName: 'Access Bank',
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
