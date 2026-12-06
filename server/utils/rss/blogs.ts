import { renderHtml } from '@comark/html'
import { Feed } from 'feed'
import { setResponseStatus } from 'h3'
import { getAllBlogs } from '~~/server/utils/content'

import {
  cleanRssHtml,
  getLatestBlogDate,
  isCacheFresh,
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
  const prefix = src.startsWith('/')
    ? ''
    : '/'
  return `${siteUrl}${prefix}${src}`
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
  const bodyObj = body as { value?: unknown }
  if (Array.isArray(bodyObj.value)) {
    return renderMiniMarkToHtml(bodyObj.value)
  }
  return renderHtml(body as Parameters<typeof renderHtml>[0])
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
  const postPath = post.path.startsWith('/')
    ? post.path
    : `/${post.path}`
  const postUrl = `${siteUrl}${postPath}`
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
  const config = useRuntimeConfig(event)
  const siteUrl = (config.public.siteUrl).replace(/\/$/, '')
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

  const feed = new Feed({
    title: options.titleSuffix
      ? `NodeWave - ${options.titleSuffix}`
      : 'NodeWave - All Technical Articles',
    description: options.description || 'Master feed containing all technical articles, architecture notes, and development logs.',
    id: feedUrl,
    link: `${siteUrl}/`,
    language: 'en',
    favicon: `${siteUrl}/favicon.ico`,
    image: `${siteUrl}/logo.png`,
    copyright: `Copyright © ${new Date().getFullYear()} NodeWave. All rights reserved.`,
    generator: 'Nodewave RSS Engine',
    feedLinks: {
      rss2: feedUrl,
      atom: `${feedUrl}.atom`,
      json: `${feedUrl}.json`,
    },
  })

  for (const post of posts) {
    feed.addItem(await createBlogFeedItem(post, siteUrl))
  }

  return renderFeedResponse(event, feed, latestDate, feedUrl, options.format || 'rss', options.relatedFeeds, siteUrl)
}
