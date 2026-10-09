import React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  message?: string
  chatUrl?: string
}

const Email = ({ name, message, chatUrl = 'https://earnwithnexora.app/dashboard' }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Nexora Support replied to your message</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={badge}><Text style={badgeText}>NEXORA SUPPORT</Text></Section>
        <Heading style={h1}>You have a new reply</Heading>
        <Text style={text}>Hello {name?.trim() || 'there'},</Text>
        <Text style={text}>Our support team replied to your live chat message:</Text>
        <Section style={card}><Text style={row}>{message}</Text></Section>
        <Button href={chatUrl} style={button}>Open live chat</Button>
        <Hr style={hr} />
        <Text style={muted}>Reply inside the live chat on the Nexora website. Nexora will never ask for your password.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Nexora Support replied to your message',
  displayName: 'Live chat reply',
  previewData: { name: 'John', message: 'Hello John, your payment is being reviewed.' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif' }
const container = { padding: '28px 24px', maxWidth: '560px' }
const badge = { marginBottom: '18px' }
const badgeText = { color: '#1d4ed8', fontSize: '12px', letterSpacing: '2px', fontWeight: 700, margin: '0' }
const h1 = { color: '#0b1220', fontSize: '24px', margin: '0 0 12px' }
const text = { color: '#26303f', fontSize: '15px', lineHeight: '24px' }
const card = { backgroundColor: '#f4f7ff', borderRadius: '12px', padding: '14px 18px', margin: '18px 0' }
const row = { color: '#0b1220', fontSize: '14px', margin: '6px 0', whiteSpace: 'pre-wrap' as const }
const button = { backgroundColor: '#1d4ed8', borderRadius: '10px', color: '#ffffff', fontSize: '14px', fontWeight: 600, padding: '12px 20px', textDecoration: 'none' }
const hr = { borderColor: '#e6ebf5', margin: '22px 0' }
const muted = { color: '#7a869a', fontSize: '12px', lineHeight: '18px' }
