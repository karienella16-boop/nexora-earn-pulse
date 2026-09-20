import React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  heading?: string
  intro?: string
  userName?: string
  userEmail?: string
  userId?: string
  uploadType?: string
  method?: string
  amount?: string
  requestId?: string
  date?: string
  status?: string
  reviewUrl?: string
  reviewLabel?: string
}

const Email = ({
  heading = 'New user activity',
  intro = 'New activity received.',
  userName,
  userEmail,
  userId,
  uploadType,
  method,
  amount,
  requestId,
  date,
  status = 'Awaiting Review',
  reviewUrl,
  reviewLabel = 'Open the Admin Panel',
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{heading} — Nexora Earn Admin</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={badge}>
          <Text style={badgeText}>NEXORA EARN ADMIN</Text>
        </Section>
        <Heading style={h1}>{heading}</Heading>
        <Text style={text}>{intro}</Text>
        <Section style={card}>
          {userName ? <Text style={row}><b>User:</b> {userName}</Text> : null}
          {userEmail ? <Text style={row}><b>Email:</b> {userEmail}</Text> : null}
          {userId ? <Text style={row}><b>User ID:</b> {userId}</Text> : null}
          {uploadType ? <Text style={row}><b>Submission type:</b> {uploadType}</Text> : null}
          {method ? <Text style={row}><b>Payment method:</b> {method}</Text> : null}
          {amount ? <Text style={row}><b>Amount:</b> {amount}</Text> : null}
          {requestId ? <Text style={row}><b>Reference ID:</b> {requestId}</Text> : null}
          {date ? <Text style={row}><b>Date:</b> {date}</Text> : null}
          <Text style={row}><b>Status:</b> {status}</Text>
        </Section>
        <Text style={text}>Please log in to the Nexora Earn Admin Panel to review this activity.</Text>
        {reviewUrl ? (
          <Button href={reviewUrl} style={button}>{reviewLabel}</Button>
        ) : null}
        <Hr style={hr} />
        <Text style={muted}>No file contents are included in this email. Open the Admin Panel to view the secure record.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => String(data?.['subject'] || 'Nexora Earn — New User Activity'),
  displayName: 'Admin activity alert',
  previewData: {
    subject: 'Nexora Earn — New User Upload',
    heading: 'New user upload',
    intro: 'New user upload received.',
    userName: 'John Doe',
    userEmail: 'john@example.com',
    uploadType: 'Payment receipt',
    date: '18 Sep 2026, 09:12',
    status: 'Awaiting Review',
    reviewUrl: 'https://earnwithnexora.app/admin/payments?status=pending',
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
const button = { backgroundColor: '#1d4ed8', borderRadius: '10px', color: '#ffffff', fontSize: '14px', fontWeight: 600, padding: '12px 20px', textDecoration: 'none' }
const hr = { borderColor: '#e6ebf5', margin: '22px 0' }
const muted = { color: '#7a869a', fontSize: '12px', lineHeight: '18px' }
