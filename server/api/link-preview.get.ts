import { getQuery } from 'h3'

type LinkPreviewPayload = {
  url: string
  hostname: string
  title: string
  description: string | null
  image: string | null
  favicon: string
  siteName: string
}

const BLOCKED_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
])

function extractMetaTag(html: string, property: string): string | null {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, 'i'),
  ]

  for (const pattern of patterns) {
    const match = html.match(pattern)
    if (match?.[1]) {
      return decodeHtmlEntities(match[1].trim())
    }
  }
  return null
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, '\'')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

function resolveUrl(base: string, candidate: string | null): string | null {
  if (!candidate)
    return null
  try {
    return new URL(candidate, base).toString()
  } catch {
    return null
  }
}

export default defineCachedEventHandler(
  async (event): Promise<LinkPreviewPayload> => {
    const { url } = getQuery(event)

    if (typeof url !== 'string' || !url) {
      throw createError({ statusCode: 400, statusMessage: 'Missing url query parameter' })
    }

    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      throw createError({ statusCode: 400, statusMessage: 'Invalid URL' })
    }

    if (!['http:', 'https:'].includes(parsed.protocol) || BLOCKED_HOSTS.has(parsed.hostname)) {
      throw createError({ statusCode: 400, statusMessage: 'Unsupported URL' })
    }

    const fallbackFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=64`

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 4500)

      const response = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; LinkPreviewBot/1.0)',
          'Accept': 'text/html,application/xhtml+xml',
        },
      })
      clearTimeout(timeout)

      const contentType = response.headers.get('content-type') ?? ''
      if (!response.ok || !contentType.includes('text/html')) {
        return {
          url: parsed.toString(),
          hostname: parsed.hostname,
          title: parsed.hostname,
          description: null,
          image: null,
          favicon: fallbackFavicon,
          siteName: parsed.hostname,
        }
      }

      const html = (await response.text()).slice(0, 120_000)

      const rawTitle
        = extractMetaTag(html, 'og:title')
          ?? extractMetaTag(html, 'twitter:title')
          ?? html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim()
          ?? parsed.hostname

      const description
        = extractMetaTag(html, 'og:description')
          ?? extractMetaTag(html, 'twitter:description')
          ?? extractMetaTag(html, 'description')

      const rawImage
        = extractMetaTag(html, 'og:image')
          ?? extractMetaTag(html, 'twitter:image')

      const rawIcon
        = html.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]+href=["']([^"']+)["']/i)?.[1]
          ?? html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:shortcut )?icon["']/i)?.[1]
          ?? null

      const siteName
        = extractMetaTag(html, 'og:site_name')
          ?? parsed.hostname.replace(/^www\./, '')

      return {
        url: parsed.toString(),
        hostname: parsed.hostname.replace(/^www\./, ''),
        title: decodeHtmlEntities(rawTitle),
        description,
        image: resolveUrl(parsed.toString(), rawImage),
        favicon: resolveUrl(parsed.toString(), rawIcon) ?? fallbackFavicon,
        siteName,
      }
    } catch {
      return {
        url: parsed.toString(),
        hostname: parsed.hostname.replace(/^www\./, ''),
        title: parsed.hostname.replace(/^www\./, ''),
        description: null,
        image: null,
        favicon: fallbackFavicon,
        siteName: parsed.hostname.replace(/^www\./, ''),
      }
    }
  },
  {
    maxAge: 60 * 60 * 24, // Cache previews for 24 hours
    getKey: event => `link-preview:${String(getQuery(event).url ?? '')}`,
  },
)
