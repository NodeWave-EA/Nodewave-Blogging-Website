import { renderHtml } from '@comark/html'
import { setResponseStatus } from 'h3'
import { getAllBlogs } from '~~/server/utils/content'

import {
  cleanRssHtml,
  createRssFeed,
  getLatestBlogDate,
  getSiteUrl,
  isCacheFresh,
  normalizePath,
  renderFeedResponse,
  renderMiniMarkToHtml,
  sortBlogsByDateDesc,
} from './shared'

import type { FeedFormat, RelatedFeedLink } from './types'
import type { H3Event } from 'h3'
import type { BlogAuthor, BlogTag, BlogType } from '~/types'

type BlogFeedOptions = {
  feedPath: string
  titleSuffix?: string
  description?: string
  format?: FeedFormat
  relatedFeeds?: RelatedFeedLink[]
  filterFn?: (post: BlogType) => boolean
}

function resolveAuthorInfo(author: BlogType['author']): { name: string, email: string } {
  if (author && typeof author === 'object') {
    const authorObj = author as BlogAuthor
    return {
      name: authorObj.name || 'NodeWave Team',
      email: authorObj.email || 'info@nodewave.net',
    }
  }
  return {
    name: typeof author === 'string'
      ? author
      : 'NodeWave Team',
    email: 'info@nodewave.net',
  }
}

function resolveCoverImageUrl(src: string | undefined, siteUrl: string): string | undefined {
  if (!src)
    return undefined
  if (src.startsWith('http'))
    return src
  return `${siteUrl}${normalizePath(src)}`
}

async function renderRawBodyHtml(body: unknown): Promise<string> {
  if (typeof body === 'string') {
    return renderHtml(body)
  }
  if (!body || typeof body !== 'object') {
    return ''
  }
  if (Array.isArray(body)) {
    return renderMiniMarkToHtml(body)
  }
  const bodyObj = body as { value?: unknown, children?: unknown }
  if (Array.isArray(bodyObj.value)) {
    return renderMiniMarkToHtml(bodyObj.value)
  }
  if (Array.isArray(bodyObj.children)) {
    return renderMiniMarkToHtml(bodyObj.children)
  }
  return renderMiniMarkToHtml(body)
}

async function renderPostBodyHtml(post: BlogType, postUrl: string, siteUrl: string): Promise<string> {
  const fallback = post.description || ''
  if (!post.body)
    return fallback

  try {
    const rawHtml = await renderRawBodyHtml(post.body)
    if (!rawHtml)
      return fallback

    const normalized = rawHtml
      .replace(/className=/g, 'class=')
      .replace(/\s*(code|language|meta)="[\s\S]*?"/g, '')
      .replace(/href="#([^"]+)"/g, `href="${postUrl}#$1"`)
      .replace(/href="\/([^"]+)"/g, `href="${siteUrl}/$1"`)
      .replace(/src="\/([^"]+)"/g, `src="${siteUrl}/$1"`)

    return cleanRssHtml(normalized)
  } catch (e) {
    console.warn(`[RSS Builder] Error rendering HTML for ${post.title}`, e)
    return fallback
  }
}

async function createBlogFeedItem(post: BlogType, siteUrl: string) {
  const postUrl = `${siteUrl}${normalizePath(post.path)}`
  const author = resolveAuthorInfo(post.author)
  const tags = Array.isArray(post.tags)
    ? (post.tags as BlogTag[])
    : []
  const categorySlug = post.category || 'general'

  const xmlCategories = [
    { name: post.category || 'General', domain: `${siteUrl}/categories/${categorySlug}` },
    ...tags.map(t => ({ name: t.name, domain: `${siteUrl}/tags/${t.slug}` })),
  ]

  return {
    title: post.title || 'Untitled Article',
    id: postUrl,
    link: postUrl,
    description: post.description || '',
    content: await renderPostBodyHtml(post, postUrl, siteUrl),
    date: post.date
      ? new Date(post.date)
      : new Date(),
    category: xmlCategories,
    image: resolveCoverImageUrl(post.coverImage?.src, siteUrl),
    author: [author],
  }
}

/**
 * Builds standard blog post RSS feed or custom filtered feeds.
 */
export async function generateBlogRssFeed(
  event: H3Event,
  options: BlogFeedOptions,
): Promise<string> {
  const siteUrl = getSiteUrl(event)
  const feedUrl = `${siteUrl}${options.feedPath}`

  const rawPosts = await getAllBlogs(event)
  const filteredPosts = options.filterFn
    ? rawPosts.filter(options.filterFn)
    : rawPosts
  const posts = sortBlogsByDateDesc(filteredPosts)

  const latestDate = getLatestBlogDate(posts)
  if (isCacheFresh(event, latestDate)) {
    setResponseStatus(event, 304)
    return ''
  }

  const feed = createRssFeed({
    title: options.titleSuffix
      ? `NodeWave - ${options.titleSuffix}`
      : 'NodeWave - All Technical Articles',
    description: options.description || 'Master feed containing all technical articles, architecture notes, and development logs.',
    feedUrl,
    link: `${siteUrl}/`,
    siteUrl,
    includeAlternateFeeds: true,
  })

  for (const post of posts) {
    feed.addItem(await createBlogFeedItem(post, siteUrl))
  }

  return renderFeedResponse(event, feed, latestDate, feedUrl, options.format || 'rss', options.relatedFeeds, siteUrl)
}
