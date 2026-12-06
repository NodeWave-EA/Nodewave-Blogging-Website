import { setResponseStatus } from 'h3'
import { getAllBlogs, getAllTags, matchesTag } from '~~/server/utils/content'

import { generateBlogRssFeed } from './blogs'
import {
  buildTaxonomyIndexFeedItem,
  createRssFeed,
  escapeXml,
  formatArticleCount,
  getLatestBlogDate,
  getSiteUrl,
  isCacheFresh,
  renderFeedResponse,
  sortBlogsByDateDesc,
} from './shared'

import type { FeedFormat, RelatedFeedLink } from './types'
import type { H3Event } from 'h3'
import type { BlogType } from '~/types'

function hasTagSlug(post: BlogType, tagSlug: string): boolean {
  return Array.isArray(post.tags) && post.tags.some(t => matchesTag(t, tagSlug))
}

/**
 * Generates individual Tag Feed (/tags/:slug/rss.xml).
 */
export async function generateTagRssFeed(
  event: H3Event,
  tagSlug: string,
  format: FeedFormat = 'rss',
): Promise<string> {
  const siteUrl = getSiteUrl(event)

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
  const siteUrl = getSiteUrl(event)
  const feedUrl = `${siteUrl}/tags/rss.xml`

  const tags = await getAllTags(event)
  const allBlogs = sortBlogsByDateDesc(await getAllBlogs(event))

  const latestDate = getLatestBlogDate(allBlogs)
  if (isCacheFresh(event, latestDate)) {
    setResponseStatus(event, 304)
    return ''
  }

  const feed = createRssFeed({
    title: 'NodeWave - Tags & Technology Topics Index',
    description: 'Index of software topics, technology frameworks, and tags.',
    feedUrl,
    link: `${siteUrl}/tags`,
    siteUrl,
  })

  for (const tag of tags) {
    const tagLabel = tag.name || tag.slug
    const tagBlogs = allBlogs.filter(blog => hasTagSlug(blog, tag.slug))
    const countLabel = formatArticleCount(tagBlogs.length)

    feed.addItem(buildTaxonomyIndexFeedItem({
      slug: tag.slug,
      displayName: `#${tagLabel}`,
      basePath: '/tags',
      blogs: tagBlogs,
      siteUrl,
      summaryHtml: `Articles tagged with <strong>#${escapeXml(tagLabel)}</strong>.`,
      listHeading: 'Tagged Articles',
      description: tag.description
        ? `${tag.description} (${countLabel})`
        : `Articles tagged under #${tagLabel}. Contains ${countLabel}.`,
    }))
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
