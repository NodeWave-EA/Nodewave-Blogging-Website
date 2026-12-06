export type ContactSubject
  = | 'article-pitch'
    | 'technical-collaboration'
    | 'engineering-consulting'
    | 'correction-feedback'
    | 'general'

export type ContactSubmission = {
  name: string
  email: string
  subject: ContactSubject
  organization?: string
  message: string
}

export type RenderedEmail = {
  subject: string
  html: string
  text: string
}

export type EmailMetadata = {
  referenceId: string
  receivedAt: string
  siteUrl: string
  siteName?: string
}

const SUBJECT_LABELS: Record<ContactSubject, string> = {
  'article-pitch': 'Article Proposal',
  'technical-collaboration': 'Technical Collaboration',
  'engineering-consulting': 'Engineering Consulting Inquiry',
  'correction-feedback': 'Article Correction or Feedback',
  'general': 'General Inquiry',
}

const THEME = {
  bg: '#0a1615',
  surface: '#112422',
  surfaceSubtle: '#0f201e',
  border: '#1a3330',
  primary: '#14b8a6',
  primaryLight: '#2dd4bf',
  text: '#f4f4f5',
  textMuted: '#a1a1aa',
  textSubtle: '#71717a',
} as const

const MONO_FONT = 'ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace'
const SANS_FONT = '-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatMessageHtml(message: string): string {
  return escapeHtml(message).replace(/\r?\n/g, '<br>')
}

function formatTimestamp(iso: string): string {
  try {
    return `${new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Africa/Nairobi',
    }).format(new Date(iso))} EAT`
  } catch {
    return iso
  }
}

function renderEmailShell(options: {
  title: string
  eyebrow: string
  heading: string
  bodyRows: string
  footerHtml: string
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${THEME.bg};color:${THEME.text};font-family:${SANS_FONT};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${THEME.bg};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;border:1px solid ${THEME.border};background-color:${THEME.surface};">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid ${THEME.border};background-color:${THEME.surfaceSubtle};">
              <p style="margin:0 0 8px 0;font-family:${MONO_FONT};font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${THEME.primaryLight};">
                ${options.eyebrow}
              </p>
              <h1 style="margin:0;font-size:20px;line-height:1.3;font-weight:700;color:${THEME.text};">
                ${options.heading}
              </h1>
            </td>
          </tr>
          ${options.bodyRows}
          <tr>
            <td style="padding:18px 28px;background-color:${THEME.surfaceSubtle};">
              ${options.footerHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function renderMetadataRow(label: string, valueHtml: string): string {
  return `<tr>
    <td style="padding:13px 28px;border-bottom:1px solid ${THEME.border};width:36%;font-family:${MONO_FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:${THEME.textMuted};">
      ${label}
    </td>
    <td style="padding:13px 28px;border-bottom:1px solid ${THEME.border};font-size:14px;color:${THEME.text};">
      ${valueHtml}
    </td>
  </tr>`
}

export function buildOwnerNotificationEmail(
  submission: ContactSubmission,
  meta: EmailMetadata,
): RenderedEmail {
  const brand = meta.siteName || 'NodeWave'
  const topicLabel = SUBJECT_LABELS[submission.subject] ?? 'General Inquiry'
  const safeName = escapeHtml(submission.name)
  const safeEmail = escapeHtml(submission.email)
  const safeOrg = submission.organization
    ? escapeHtml(submission.organization)
    : 'Not provided'
  const safeTopic = escapeHtml(topicLabel)
  const safeRef = escapeHtml(meta.referenceId)
  const formattedTime = escapeHtml(formatTimestamp(meta.receivedAt))
  const messageHtml = formatMessageHtml(submission.message)

  const subject = `[${brand}] ${topicLabel} - ${submission.name}`

  const metadataRows = [
    renderMetadataRow('Name', `<strong style="font-weight:600;color:${THEME.text};">${safeName}</strong>`),
    renderMetadataRow(
      'Email',
      `<a href="mailto:${safeEmail}" style="color:${THEME.primaryLight};text-decoration:none;font-family:${MONO_FONT};font-size:13px;">${safeEmail}</a>`,
    ),
    renderMetadataRow('Subject', safeTopic),
    renderMetadataRow('Organization', `<span style="color:${THEME.textMuted};">${safeOrg}</span>`),
    renderMetadataRow(
      'Received',
      `<span style="font-family:${MONO_FONT};font-size:12px;color:${THEME.textMuted};">${formattedTime}</span>`,
    ),
  ].join('')

  const bodyRows = `
    <tr>
      <td style="padding:0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
          ${metadataRows}
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;border-bottom:1px solid ${THEME.border};">
        <p style="margin:0 0 10px 0;font-family:${MONO_FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:${THEME.textMuted};">
          Message
        </p>
        <div style="padding:16px;border:1px solid ${THEME.border};background-color:${THEME.bg};font-size:14px;line-height:1.65;color:${THEME.text};">
          ${messageHtml}
        </div>
      </td>
    </tr>`

  const footerHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td style="font-family:${MONO_FONT};font-size:11px;color:${THEME.textSubtle};">
          Reference: ${safeRef}
        </td>
        <td align="right">
          <a href="mailto:${safeEmail}?subject=${encodeURIComponent(`Re: ${topicLabel}`)}" style="display:inline-block;padding:8px 14px;border:1px solid ${THEME.primary};background-color:${THEME.bg};color:${THEME.primaryLight};font-family:${MONO_FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.08em;text-decoration:none;">
            Reply
          </a>
        </td>
      </tr>
    </table>`

  const html = renderEmailShell({
    title: subject,
    eyebrow: `${escapeHtml(brand)} Contact Form`,
    heading: `New Inquiry from ${safeName}`,
    bodyRows,
    footerHtml,
  })

  const text = [
    `${brand} Contact Form`,
    `New Inquiry from ${submission.name}`,
    '',
    `Name:         ${submission.name}`,
    `Email:        ${submission.email}`,
    `Subject:      ${topicLabel}`,
    `Organization: ${submission.organization || 'Not provided'}`,
    `Received:     ${formatTimestamp(meta.receivedAt)}`,
    `Reference:    ${meta.referenceId}`,
    '',
    'Message:',
    submission.message,
  ].join('\n')

  return { subject, html, text }
}

export function buildAutoReplyEmail(
  submission: ContactSubmission,
  meta: EmailMetadata,
): RenderedEmail {
  const brand = meta.siteName || 'NodeWave'
  const topicLabel = SUBJECT_LABELS[submission.subject] ?? 'General Inquiry'
  const firstName = submission.name.trim().split(/\s+/)[0] || submission.name
  const safeBrand = escapeHtml(brand)
  const safeFirstName = escapeHtml(firstName)
  const safeTopic = escapeHtml(topicLabel)
  const safeRef = escapeHtml(meta.referenceId)
  const cleanSiteUrl = meta.siteUrl.replace(/\/$/, '')
  const safeSiteUrl = escapeHtml(cleanSiteUrl)
  const messageHtml = formatMessageHtml(submission.message)

  const subject = `Inquiry received (${meta.referenceId}) - ${brand}`

  const bodyRows = `
    <tr>
      <td style="padding:24px 28px;border-bottom:1px solid ${THEME.border};font-size:14px;line-height:1.65;color:${THEME.textMuted};">
        <p style="margin:0 0 14px 0;">
          Hello ${safeFirstName},
        </p>
        <p style="margin:0 0 14px 0;">
          Thank you for contacting <strong style="color:${THEME.text};">${safeBrand}</strong>. We have received your message and will respond within <strong style="color:${THEME.text};">24 to 48 hours</strong> (EAT / UTC+3).
        </p>
        <p style="margin:0;">
          If you need to add further details or documentation, please reply directly to this email.
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 28px;border-bottom:1px solid ${THEME.border};">
        <p style="margin:0 0 12px 0;font-family:${MONO_FONT};font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:${THEME.textMuted};">
          Copy of Your Message
        </p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid ${THEME.border};background-color:${THEME.bg};">
          <tr>
            <td style="padding:12px 16px;border-bottom:1px solid ${THEME.border};font-family:${MONO_FONT};font-size:11px;color:${THEME.textMuted};">
              Subject: <span style="color:${THEME.text};">${safeTopic}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 16px;font-size:13px;line-height:1.6;color:${THEME.textMuted};">
              ${messageHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>`

  const footerHtml = `
    <p style="margin:0 0 6px 0;font-size:13px;color:${THEME.text};font-weight:600;">
      ${safeBrand} Team
    </p>
    <p style="margin:0 0 14px 0;font-family:${MONO_FONT};font-size:11px;color:${THEME.textMuted};">
      Nairobi, Kenya
    </p>
    <p style="margin:0;font-family:${MONO_FONT};font-size:11px;">
      <a href="${safeSiteUrl}/blogs" style="color:${THEME.primaryLight};text-decoration:none;">Articles</a>
      &nbsp;&middot;&nbsp;
      <a href="${safeSiteUrl}/authors" style="color:${THEME.primaryLight};text-decoration:none;">Authors</a>
      &nbsp;&middot;&nbsp;
      <a href="${safeSiteUrl}/rss.xml" style="color:${THEME.primaryLight};text-decoration:none;">RSS Feed</a>
    </p>`

  const html = renderEmailShell({
    title: subject,
    eyebrow: `Reference: ${safeRef}`,
    heading: 'We have received your message.',
    bodyRows,
    footerHtml,
  })

  const text = [
    `Reference: ${meta.referenceId}`,
    '',
    `Hello ${firstName},`,
    '',
    `Thank you for contacting ${brand}. We have received your message and will respond within 24 to 48 hours (EAT / UTC+3).`,
    '',
    'If you need to add further details or documentation, please reply directly to this email.',
    '',
    `Subject: ${topicLabel}`,
    'Copy of Your Message:',
    submission.message,
    '',
    `${brand} Team`,
    'Nairobi, Kenya',
    `${cleanSiteUrl}/blogs`,
  ].join('\n')

  return { subject, html, text }
}
