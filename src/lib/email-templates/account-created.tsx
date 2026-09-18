import React from 'react'
import { Body, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
}

const Email = ({ name }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your Nexora Earn account was created successfully</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={badge}>
          <Text style={badgeText}>NEXORA EARN</Text>
        </Section>
        <Heading style={h1}>Your account was created successfully</Heading>
        <Text style={text}>Hello {name?.trim() || 'there'},</Text>
        <Text style={text}>Your Nexora Earn account has been created successfully.</Text>
        <Text style={text}>You can now log in to your account and access your Nexora Earn dashboard.</Text>
        <Text style={text}>Thank you for joining Nexora Earn.</Text>
        <Text style={text}>Nexora Earn Team</Text>
        <Hr style={hr} />
        <Text style={muted}>You are receiving this because an account was created with this email address.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Your Nexora Earn Account Was Created Successfully',
  displayName: 'Account created',
  previewData: { name: 'John' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Helvetica, Arial, sans-serif' }
const container = { padding: '28px 24px', maxWidth: '560px' }
const badge = { marginBottom: '18px' }
const badgeText = { color: '#1d4ed8', fontSize: '12px', letterSpacing: '2px', fontWeight: 700, margin: '0' }
const h1 = { color: '#0b1220', fontSize: '24px', margin: '0 0 12px' }
const text = { color: '#26303f', fontSize: '15px', lineHeight: '24px' }
const hr = { borderColor: '#e6ebf5', margin: '22px 0' }
const muted = { color: '#7a869a', fontSize: '12px', lineHeight: '18px' }
