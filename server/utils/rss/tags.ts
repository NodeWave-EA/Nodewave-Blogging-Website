import { Feed } from 'feed'
import { setResponseStatus } from 'h3'
import { getAllBlogs, getAllTags, matchesTag } from '~~/server/utils/content'

import { generateBlogRssFeed } from './blogs'
import {
  cleanRssHtml,
  escapeXml,
  formatDate,
  getLatestBlogDate,
  isCacheFresh,
  renderFeedResponse,
  sortBlogsByDateDesc,
} from './shared'

import type { FeedFormat, RelatedFeedLink } from './types'
import type { H3Event } from 'h3'

type TagRecord = Awaited<ReturnType<typeof getAllTags>>[number]
type BlogRecord = Awaited<ReturnType<typeof getAllBlogs>>[number]

function hasTagSlug(post: BlogRecord, tagSlug: string): boolean {
  return Array.isArray(post.tags) && post.tags.some(t => matchesTag(t, tagSlug))
}

function buildTagArticlesHtml(
  tagLabel: string,
  tagBlogs: BlogRecord[],
  siteUrl: string,
): string {
  const header = `<p>Articles tagged with <strong>#${escapeXml(tagLabel)}</strong>.</p>`
  if (tagBlogs.length === 0)
    return header

  const items = tagBlogs.map((b) => {
    const bPath = b.path.startsWith('/')
      ? b.path
      : `/${b.path}`
    const dateFormatted = b.date
      ? ` - <em>${formatDate(b.date)}</em>`
      : ''
    return `<li><a href="${siteUrl}${bPath}">${escapeXml(b.title || 'Untitled')}</a>${dateFormatted}</li>`
  }).join('')

  return `${header}<h3>Tagged Articles (${tagBlogs.length}):</h3><ul>${items}</ul>`
}

function createTagIndexFeedItem(
  tag: TagRecord,
  allBlogs: BlogRecord[],
  siteUrl: string,
) {
  const tagUrl = `${siteUrl}/tags/${tag.slug}`
  const tagLabel = tag.name || tag.slug
  const tagBlogs = allBlogs.filter(blog => hasTagSlug(blog, tag.slug))

  const count = tagBlogs.length
  const countLabel = `${count} ${count === 1
    ? 'article'
    : 'articles'}`
  const description = tag.description
    ? `${tag.description} (${countLabel})`
    : `Articles tagged under #${tagLabel}. Contains ${countLabel}.`

  return {
    title: `#${tagLabel} (${countLabel})`,
    id: tagUrl,
    link: tagUrl,
    description,
    content: cleanRssHtml(buildTagArticlesHtml(tagLabel, tagBlogs, siteUrl)),
    date: getLatestBlogDate(tagBlogs),
  }
}

/**
 * Generates individual Tag Feed (/tags/:slug/rss.xml).
 */
export async function generateTagRssFeed(
  event: H3Event,
  tagSlug: string,
  format: FeedFormat = 'rss',
): Promise<string> {
  const config = useRuntimeConfig(event)
  const siteUrl = config.public.siteUrl.replace(/\/$/, '')

  const tags = await getAllTags(event)
  const tag = tags.find(t => t.slug === tagSlug)
  const tagName = tag?.name || tagSlug

  return generateBlogRssFeed(event, {
    feedPath: `/tags/${tagSlug}/rss.xml`,
    titleSuffix: `Tag: #${tagName}`,
    description: tag?.description || `Technical articles, guides, and engineering notes tagged with #${tagName} on NodeWave.`,
    format,
    relatedFeeds: [
      { rel: 'up', href: `${siteUrl}/tags/rss.xml`, title: 'Tags Index Feed' },
      { rel: 'up', href: `${siteUrl}/rss.xml`, title: 'Master Root Feed' },
    ],
    filterFn: post => hasTagSlug(post, tagSlug),
  })
}

/**
 * Generates Tags Feed Index (/tags/rss.xml).
 */
export async function generateTagsRssFeed(
  event: H3Event,
  format: FeedFormat = 'rss',
  extraRelatedFeeds: RelatedFeedLink[] = [],
): Promise<string> {
  const config = useRuntimeConfig(event)
  const siteUrl = config.public.siteUrl.replace(/\/$/, '')
  const feedUrl = `${siteUrl}/tags/rss.xml`

  const tags = await getAllTags(event)
  const allBlogs = sortBlogsByDateDesc(await getAllBlogs(event))

  const latestDate = getLatestBlogDate(allBlogs)
  if (isCacheFresh(event, latestDate)) {
    setResponseStatus(event, 304)
    return ''
  }

  const feed = new Feed({
    title: 'NodeWave - Tags & Technology Topics Index',
    description: 'Index of software topics, technology frameworks, and tags.',
    id: feedUrl,
    link: `${siteUrl}/tags`,
    language: 'en',
    generator: 'Nodewave RSS Engine',
    feedLinks: { rss2: feedUrl },
  })

  for (const tag of tags) {
    feed.addItem(createTagIndexFeedItem(tag, allBlogs, siteUrl))
  }

  const tagRelatedFeeds: RelatedFeedLink[] = tags.map(tag => ({
    rel: 'related',
    href: `${siteUrl}/tags/${tag.slug}/rss.xml`,
    title: `#${tag.name} Tag Feed`,
  }))

  const allRelatedFeeds: RelatedFeedLink[] = [
    { rel: 'up', href: `${siteUrl}/rss.xml`, title: 'Master Root Feed' },
    ...tagRelatedFeeds,
    ...extraRelatedFeeds,
  ]

  return renderFeedResponse(event, feed, latestDate, feedUrl, format, allRelatedFeeds, siteUrl)
}
