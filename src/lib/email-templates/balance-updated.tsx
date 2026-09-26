import React from 'react'
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  amount?: string
  newBalance?: string
  reason?: string
  increase?: boolean
}

const Email = ({ name, amount, newBalance, reason, increase }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your Nexora balance has been updated</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={badge}>
          <Text style={badgeText}>NEXORA</Text>
        </Section>
        <Heading style={h1}>{increase ? 'Balance updated 🎉' : 'Balance updated'}</Heading>
        <Text style={text}>Hello {name?.trim() || 'there'},</Text>
        <Text style={text}>Your Nexora account balance has been successfully updated.</Text>
        <Section style={card}>
          {amount ? <Text style={row}><b>{increase ? 'Amount added:' : 'Amount:'}</b> {amount}</Text> : null}
          {newBalance ? <Text style={row}><b>New balance:</b> {newBalance}</Text> : null}
          {!increase && reason ? <Text style={row}><b>Note:</b> {reason}</Text> : null}
        </Section>
        <Text style={text}>Thank you for your continued participation.</Text>
        <Text style={text}>Regards,<br />Nexora Team</Text>
        <Hr style={hr} />
        <Text style={muted}>You are receiving this because this activity happened on your Nexora account.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Record<string, any>) =>
    data['increase'] ? 'Your Nexora balance has been updated 🎉' : 'Nexora — Balance Updated',
  displayName: 'Balance updated',
  previewData: { name: 'John Doe', amount: '₦20,000', newBalance: '₦23,000', increase: true },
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
