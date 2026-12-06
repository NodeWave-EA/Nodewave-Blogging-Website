import nodemailer from 'nodemailer'
import { z } from 'zod'
import { buildAutoReplyEmail, buildOwnerNotificationEmail } from '~~/server/utils/contact-email-templates'

import type { Transporter } from 'nodemailer'

const contactBodySchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(100),
  email: z.string().trim().email('Please provide a valid email address.').max(160),
  subject: z.enum([
    'article-pitch',
    'technical-collaboration',
    'engineering-consulting',
    'correction-feedback',
    'general',
  ]).default('general'),
  organization: z.string().trim().max(120).optional(),
  message: z.string().trim().min(20, 'Please provide at least 20 characters.').max(4000),
  turnstileToken: z.string().min(1, 'Please complete the security verification.'),
  website: z.string().max(0).optional(),
})

type SmtpConfig = {
  host: string
  port: string | number
  secure: string | boolean
  user: string
  pass: string
  contactFromName?: string
  contactFromEmail?: string
  contactToEmail?: string
}

let cachedTransporter: Transporter | null = null
let cachedTransportKey = ''

function getSmtpTransporter(smtp: SmtpConfig): Transporter {
  const port = Number(smtp.port) || 465
  const secure = String(smtp.secure) === 'true' || port === 465
  const key = `${smtp.host}:${port}:${secure}:${smtp.user}`

  if (cachedTransporter && cachedTransportKey === key) {
    return cachedTransporter
  }

  cachedTransporter = nodemailer.createTransport({
    host: smtp.host,
    port,
    secure,
    pool: true,
    maxConnections: 3,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
  })

  cachedTransportKey = key
  return cachedTransporter
}

function createReferenceId(): string {
  const randomPart = crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
  return `NW-${randomPart}`
}

export default defineEventHandler(async (event) => {
  const rawBody = await readBody(event)
  const parsed = contactBodySchema.safeParse(rawBody)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Validation failed. Please review the form fields.',
      data: parsed.error.flatten().fieldErrors,
    })
  }

  const { turnstileToken, website, ...submission } = parsed.data

  if (website) {
    return {
      ok: true,
      receivedAt: new Date().toISOString(),
    }
  }

  const verification = await verifyTurnstileToken(turnstileToken)
  if (!verification.success) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Security verification failed. Please try again.',
    })
  }

  const runtimeConfig = useRuntimeConfig(event)
  const siteUrl = runtimeConfig.public.siteUrl
  const siteName = runtimeConfig.public.siteName || 'NodeWave'
  const smtp = runtimeConfig.smtp as SmtpConfig | undefined

  if (!smtp?.host || !smtp?.user || !smtp?.pass) {
    console.error('[Contact API] Missing SMTP configuration.')
    throw createError({
      statusCode: 503,
      statusMessage: 'Email service is currently unavailable. Please contact info@nodewave.net directly.',
    })
  }

  const receivedAt = new Date().toISOString()
  const referenceId = createReferenceId()
  const fromName = smtp.contactFromName || siteName
  const fromEmail = smtp.contactFromEmail || smtp.user
  const fromAddress = `"${fromName.replace(/"/g, '')}" <${fromEmail}>`
  const toAddress = smtp.contactToEmail || smtp.user

  const meta = {
    referenceId,
    receivedAt,
    siteUrl,
    siteName,
  }
  const ownerEmail = buildOwnerNotificationEmail(submission, meta)
  const autoReplyEmail = buildAutoReplyEmail(submission, meta)
  const transporter = getSmtpTransporter(smtp)

  try {
    const ownerInfo = await transporter.sendMail({
      from: fromAddress,
      to: toAddress,
      replyTo: `"${submission.name.replace(/"/g, '')}" <${submission.email}>`,
      subject: ownerEmail.subject,
      html: ownerEmail.html,
      text: ownerEmail.text,
    })

    await transporter.sendMail({
      from: fromAddress,
      to: submission.email,
      replyTo: toAddress,
      subject: autoReplyEmail.subject,
      html: autoReplyEmail.html,
      text: autoReplyEmail.text,
      headers: {
        'Auto-Submitted': 'auto-replied',
        'X-Auto-Response-Suppress': 'All',
      },
    }).catch((autoReplyErr) => {
      console.warn('[Contact API] Auto-reply delivery failed:', autoReplyErr)
    })

    return {
      ok: true,
      referenceId,
      receivedAt,
      messageId: ownerInfo.messageId,
    }
  } catch (err) {
    console.error('[Contact API] SMTP send failed:', err)
    throw createError({
      statusCode: 502,
      statusMessage: 'Unable to send your message at this time. Please try again later.',
    })
  }
})
