import { Feed } from 'feed'
import { getHeader, setHeaders } from 'h3'

import type { FeedFormat, RelatedFeedLink } from './types'
import type { H3Event } from 'h3'
import type { BlogType } from '~/types'

const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])

const STANDARD_HTML_TAGS = new Set([
  'a',
  'abbr',
  'address',
  'article',
  'aside',
  'audio',
  'b',
  'base',
  'bdi',
  'bdo',
  'blockquote',
  'body',
  'br',
  'button',
  'canvas',
  'caption',
  'cite',
  'code',
  'col',
  'colgroup',
  'data',
  'datalist',
  'dd',
  'del',
  'details',
  'dfn',
  'dialog',
  'div',
  'dl',
  'dt',
  'em',
  'embed',
  'fieldset',
  'figcaption',
  'figure',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'head',
  'header',
  'hgroup',
  'hr',
  'html',
  'i',
  'iframe',
  'img',
  'input',
  'ins',
  'kbd',
  'label',
  'legend',
  'li',
  'link',
  'main',
  'map',
  'mark',
  'menu',
  'meta',
  'meter',
  'nav',
  'noscript',
  'object',
  'ol',
  'optgroup',
  'option',
  'output',
  'p',
  'param',
  'picture',
  'pre',
  'progress',
  'q',
  'rp',
  'rt',
  'ruby',
  's',
  'samp',
  'script',
  'section',
  'select',
  'small',
  'source',
  'span',
  'strong',
  'style',
  'sub',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'template',
  'textarea',
  'tfoot',
  'th',
  'thead',
  'time',
  'title',
  'tr',
  'track',
  'u',
  'ul',
  'var',
  'video',
  'wbr',
])

export type FeedInitOptions = {
  title: string
  description: string
  feedUrl: string
  link: string
  siteUrl: string
  includeAlternateFeeds?: boolean
}

export type TaxonomyIndexItemInput = {
  slug: string
  displayName: string
  basePath: string
  blogs: BlogType[]
  siteUrl: string
  summaryHtml: string
  listHeading: string
  description: string
}

/**
 * Resolves the normalized public site URL from runtime config.
 */
export function getSiteUrl(event: H3Event): string {
  const config = useRuntimeConfig(event)
  return (config.public.siteUrl || '').replace(/\/$/, '')
}

/**
 * Ensures a relative path starts with a single leading slash.
 */
export function normalizePath(path: string): string {
  return path.startsWith('/')
    ? path
    : `/${path}`
}

/**
 * Formats an article count label (e.g., "1 article", "4 articles").
 */
export function formatArticleCount(count: number): string {
  return `${count} ${count === 1
    ? 'article'
    : 'articles'}`
}

/**
 * Creates a standardized Feed instance for NodeWave endpoints.
 */
export function createRssFeed(options: FeedInitOptions): Feed {
  const feedLinks: Record<string, string> = { rss2: options.feedUrl }
  if (options.includeAlternateFeeds) {
    feedLinks.atom = `${options.feedUrl}.atom`
    feedLinks.json = `${options.feedUrl}.json`
  }

  return new Feed({
    title: options.title,
    description: options.description,
    id: options.feedUrl,
    link: options.link,
    language: 'en',
    favicon: `${options.siteUrl}/favicon.ico`,
    image: `${options.siteUrl}/logo.png`,
    copyright: `Copyright © ${new Date().getFullYear()} NodeWave. All rights reserved.`,
    generator: 'Nodewave RSS Engine',
    feedLinks,
  })
}

/**
 * Builds a standardized feed item for taxonomy index feeds (Authors, Categories, Tags).
 */
export function buildTaxonomyIndexFeedItem(input: TaxonomyIndexItemInput) {
  const itemUrl = `${input.siteUrl}${normalizePath(input.basePath)}/${input.slug}`
  const count = input.blogs.length
  const countLabel = formatArticleCount(count)

  let html = `<p>${input.summaryHtml}</p>`
  if (count > 0) {
    const listItems = input.blogs.map((blog) => {
      const blogPath = normalizePath(blog.path)
      const dateFormatted = blog.date
        ? ` - <em>${formatDate(blog.date)}</em>`
        : ''
      return `<li><a href="${input.siteUrl}${blogPath}">${escapeXml(blog.title || 'Untitled')}</a>${dateFormatted}</li>`
    }).join('')

    html += `<h3>${input.listHeading} (${count}):</h3><ul>${listItems}</ul>`
  }

  return {
    title: `${input.displayName} (${countLabel})`,
    id: itemUrl,
    link: itemUrl,
    description: input.description,
    content: cleanRssHtml(html),
    date: getLatestBlogDate(input.blogs),
  }
}

/**
 * Safely escapes special XML characters.
 */
export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Formats a raw date value into a human-readable date string.
 */
export function formatDate(dateInput?: string | Date): string {
  if (!dateInput)
    return ''
  const d = new Date(dateInput)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

/**
 * Sorts an array of blogs in descending order by publication date.
 */
export function sortBlogsByDateDesc(blogs: BlogType[]): BlogType[] {
  return [...blogs].sort((a, b) => {
    const timeA = a.date
      ? new Date(a.date).getTime()
      : 0
    const timeB = b.date
      ? new Date(b.date).getTime()
      : 0
    return timeB - timeA
  })
}

/**
 * Retrieves the latest valid date from a list of blogs or defaults to current date.
 */
export function getLatestBlogDate(blogs: BlogType[]): Date {
  const dates = blogs
    .map(b => (b.date
      ? new Date(b.date).getTime()
      : 0))
    .filter(t => !Number.isNaN(t) && t > 0)

  return dates.length > 0
    ? new Date(Math.max(...dates))
    : new Date()
}

/**
 * Renders a tag name, props object, and children array into a valid HTML string.
 */
function renderHtmlElement(rawTag: string, props: Record<string, any>, children: any[]): string {
  let tagName = rawTag.toLowerCase()

  if (tagName === 'codespan' || tagName === 'code-inline' || tagName === 'inline-code' || tagName === 'codeinline') {
    tagName = 'code'
  } else if (tagName === 'binding' || tagName === 'component') {
    return children.map(renderMiniMarkNode).join('')
  }

  if (!STANDARD_HTML_TAGS.has(tagName)) {
    tagName = 'div'
  }

  let attrStr = ''
  for (const [key, val] of Object.entries(props)) {
    if (val == null || val === false)
      continue
    if (key.startsWith('__') || key === 'key' || key === 'v-bind')
      continue

    if (val === true) {
      attrStr += ` ${key}`
    } else {
      attrStr += ` ${key}="${escapeXml(String(val))}"`
    }
  }

  if (VOID_ELEMENTS.has(tagName)) {
    return `<${tagName}${attrStr} />`
  }

  const innerHtml = children.map(renderMiniMarkNode).join('')
  return `<${tagName}${attrStr}>${innerHtml}</${tagName}>`
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function resolveObjectTag(node: Record<string, any>): string | null {
  const candidate = node.tag || node.name || (node.type === 'element'
    ? 'div'
    : null)
  return typeof candidate === 'string' && candidate.length > 0
    ? candidate
    : null
}

function renderObjectAstNode(node: Record<string, any>): string {
  const isTextNode = node.type === 'text'
    || (typeof node.value === 'string' && !node.tag && !node.type)
  if (isTextNode) {
    return escapeXml(node.value || '')
  }

  const children = Array.isArray(node.children)
    ? node.children
    : []
  if (node.type === 'root') {
    return children.map(renderMiniMarkNode).join('')
  }

  const rawTag = resolveObjectTag(node)
  if (rawTag) {
    return renderHtmlElement(rawTag, node.props || node.attributes || {}, children)
  }

  if (children.length > 0) {
    return children.map(renderMiniMarkNode).join('')
  }

  return node.value !== undefined
    ? escapeXml(String(node.value))
    : ''
}

function renderArrayAstNode(node: any[]): string {
  if (node.length === 0)
    return ''

  const [first, second, ...rest] = node
  if (typeof first === 'string' && /^[\w:-]+$/.test(first)) {
    const hasProps = isPlainObject(second)
    const props = hasProps
      ? second
      : {}
    const children = hasProps
      ? rest
      : node.slice(1)
    return renderHtmlElement(first, props, children)
  }

  return node.map(renderMiniMarkNode).join('')
}

/**
 * Recursively parses Nuxt Content v2/v3 AST nodes (Object & MiniMark Tuples) to valid HTML string.
 */
export function renderMiniMarkNode(node: any): string {
  if (node == null)
    return ''

  if (typeof node === 'string') {
    return escapeXml(node)
  }

  if (typeof node === 'number' || typeof node === 'boolean') {
    return String(node)
  }

  if (Array.isArray(node)) {
    return renderArrayAstNode(node)
  }

  if (typeof node === 'object') {
    return renderObjectAstNode(node)
  }

  return ''
}

/**
 * Entry point for rendering MiniMark / Nuxt Content AST value trees.
 */
export function renderMiniMarkToHtml(nodes: any): string {
  if (!nodes)
    return ''
  if (Array.isArray(nodes)) {
    return nodes.map(renderMiniMarkNode).join('')
  }
  return renderMiniMarkNode(nodes)
}

/**
 * Sanitizes HTML content for RSS consumption and strips orphaned tags.
 */
export function cleanRssHtml(html: string): string {
  if (!html)
    return ''
  let cleaned = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/class="\[\\?&quot;(.*?)\\?&quot;\]"/g, 'class="$1"')
    .replace(/class="\["(.*?)"\]"/g, 'class="$1"')
    .replace(/class="([^"]*)"@[^"]*"/g, 'class="$1"')
    .replace(/\s*__ignoreMap(=("[^"]*"|'[^']*'))?/g, '')
    .trim()

  cleaned = cleaned.replace(/^(?:\s*<\/span>)+/gi, '')
  return cleaned
}

/**
 * Evaluates If-Modified-Since headers for 304 responses.
 */
export function isCacheFresh(event: H3Event, latestDate: Date): boolean {
  const ifModifiedSince = getHeader(event, 'if-modified-since')
  if (ifModifiedSince) {
    const clientDate = new Date(ifModifiedSince)
    if (!Number.isNaN(clientDate.getTime()) && clientDate >= latestDate) {
      return true
    }
  }
  return false
}

/**
 * Injects absolute XSL stylesheet reference, Atom/Media RSS namespaces, and relational links.
 */
export function finalizeXmlOutput(
  rawXml: string,
  selfUrl: string,
  relatedFeeds: RelatedFeedLink[] = [],
  siteUrl: string,
): string {
  let xml = rawXml
  const xslUrl = `${siteUrl.replace(/\/$/, '')}/feed.xsl`

  if (!xml.includes('xml-stylesheet')) {
    xml = xml.replace(
      /<\?xml\s+version="1\.0"\s+encoding="utf-8"\?>/i,
      `<?xml version="1.0" encoding="utf-8"?>\n<?xml-stylesheet type="text/xsl" href="${escapeXml(xslUrl)}"?>`,
    )
  }

  xml = xml.replace(/<rss\s+version="2\.0"/i, (match) => {
    let extraAttrs = ''
    if (!xml.includes('xmlns:atom')) {
      extraAttrs += ' xmlns:atom="http://www.w3.org/2005/Atom"'
    }
    if (!xml.includes('xmlns:media')) {
      extraAttrs += ' xmlns:media="https://search.yahoo.com/mrss/"'
    }
    if (!xml.includes('xmlns:dc')) {
      extraAttrs += ' xmlns:dc="http://purl.org/dc/elements/1.1/"'
    }
    if (!xml.includes('xmlns:content')) {
      extraAttrs += ' xmlns:content="http://purl.org/rss/1.0/modules/content/"'
    }
    return `${match}${extraAttrs}`
  })

  let atomLinks = `  <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />`
  for (const feed of relatedFeeds) {
    atomLinks += `\n        <atom:link href="${escapeXml(feed.href)}" rel="${feed.rel}" type="application/rss+xml" title="${escapeXml(feed.title)}" />`
  }

  return xml.replace('<channel>', `<channel>\n        ${atomLinks}`)
}

const FORMAT_CONTENT_TYPES: Record<FeedFormat, string> = {
  rss: 'application/xml; charset=utf-8',
  atom: 'application/atom+xml; charset=utf-8',
  json: 'application/feed+json; charset=utf-8',
}

/**
 * Sets appropriate Content-Type & caching headers and serializes the feed response.
 */
export function renderFeedResponse(
  event: H3Event,
  feed: Feed,
  latestDate: Date,
  feedUrl: string,
  format: FeedFormat = 'rss',
  relatedFeeds: RelatedFeedLink[] = [],
  siteUrl: string,
): string {
  setHeaders(event, {
    'Content-Type': FORMAT_CONTENT_TYPES[format],
    'Cache-Control': 'public, max-age=3600, must-revalidate',
    'Last-Modified': latestDate.toUTCString(),
    'X-Content-Type-Options': 'nosniff',
  })

  if (format === 'json')
    return feed.json1()
  if (format === 'atom')
    return feed.atom1()

  return finalizeXmlOutput(feed.rss2(), feedUrl, relatedFeeds, siteUrl)
}
