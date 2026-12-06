import { setResponseStatus } from 'h3'
import { getAllAuthors, getAllBlogs } from '~~/server/utils/content'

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

import type { FeedFormat } from './types'
import type { H3Event } from 'h3'
import type { BlogType } from '~/types'

function matchesAuthor(post: BlogType, authorSlug: string): boolean {
  if (typeof post.author === 'object' && post.author?.slug) {
    return post.author.slug === authorSlug
  }
  return typeof post.author === 'string' && post.author === authorSlug
}

/**
 * Generates individual Author Feed (/authors/:slug/rss.xml).
 */
export async function generateAuthorRssFeed(
  event: H3Event,
  authorSlug: string,
  format: FeedFormat = 'rss',
): Promise<string> {
  const siteUrl = getSiteUrl(event)

  return generateBlogRssFeed(event, {
    feedPath: `/authors/${authorSlug}/rss.xml`,
    titleSuffix: `Articles by ${authorSlug}`,
    description: `RSS feed for articles and insights authored by ${authorSlug} on NodeWave.`,
    format,
    relatedFeeds: [
      { rel: 'up', href: `${siteUrl}/authors/rss.xml`, title: 'Authors Roster Feed' },
      { rel: 'up', href: `${siteUrl}/rss.xml`, title: 'Master Root Feed' },
    ],
    filterFn: post => matchesAuthor(post, authorSlug),
  })
}

/**
 * Generates Authors Feed Index (/authors/rss.xml).
 */
export async function generateAuthorsRssFeed(event: H3Event, format: FeedFormat = 'rss'): Promise<string> {
  const siteUrl = getSiteUrl(event)
  const feedUrl = `${siteUrl}/authors/rss.xml`

  const authors = await getAllAuthors(event)
  const allBlogs = sortBlogsByDateDesc(await getAllBlogs(event))

  const latestDate = getLatestBlogDate(allBlogs)
  if (isCacheFresh(event, latestDate)) {
    setResponseStatus(event, 304)
    return ''
  }

  const feed = createRssFeed({
    title: 'NodeWave - Editorial Roster & Authors Index',
    description: 'Index of core contributors, technical architects, and their published articles.',
    feedUrl,
    link: `${siteUrl}/authors`,
    siteUrl,
  })

  for (const author of authors) {
    const authorLabel = author.name || author.slug
    const authorBlogs = allBlogs.filter(blog => matchesAuthor(blog, author.slug))
    const countLabel = formatArticleCount(authorBlogs.length)

    feed.addItem(buildTaxonomyIndexFeedItem({
      slug: author.slug,
      displayName: authorLabel,
      basePath: '/authors',
      blogs: authorBlogs,
      siteUrl,
      summaryHtml: escapeXml(author.description || `Core technical contributor at NodeWave (${countLabel}).`),
      listHeading: 'Published Articles',
      description: author.description
        ? `${author.description} (${countLabel})`
        : `Author profile for ${authorLabel}. Total published: ${countLabel}.`,
    }))
  }

  return renderFeedResponse(
    event,
    feed,
    latestDate,
    feedUrl,
    format,
    [
      { rel: 'up', href: `${siteUrl}/rss.xml`, title: 'Master Root Feed' },
    ],
    siteUrl,
  )
}
