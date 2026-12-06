import { Feed } from 'feed'
import { setResponseStatus } from 'h3'
import { getAllAuthors, getAllBlogs } from '~~/server/utils/content'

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

import type { FeedFormat } from './types'
import type { H3Event } from 'h3'
import type { BlogAuthor, BlogType } from '~/types'

function matchesAuthor(post: BlogType, authorSlug: string): boolean {
  if (typeof post.author === 'object' && post.author?.slug) {
    return post.author.slug === authorSlug
  }
  return typeof post.author === 'string' && post.author === authorSlug
}

function buildAuthorArticlesHtml(
  author: BlogAuthor,
  authorBlogs: BlogType[],
  countLabel: string,
  siteUrl: string,
): string {
  const summary = `<p>${escapeXml(author.description || `Core technical contributor at NodeWave (${countLabel}).`)}</p>`
  if (authorBlogs.length === 0)
    return summary

  const listItems = authorBlogs.map((b) => {
    const bPath = b.path.startsWith('/')
      ? b.path
      : `/${b.path}`
    const dateFormatted = b.date
      ? ` - <em>${formatDate(b.date)}</em>`
      : ''
    return `<li><a href="${siteUrl}${bPath}">${escapeXml(b.title || 'Untitled')}</a>${dateFormatted}</li>`
  }).join('')

  return `${summary}<h3>Published Articles (${authorBlogs.length}):</h3><ul>${listItems}</ul>`
}

function createAuthorIndexFeedItem(
  author: BlogAuthor,
  allBlogs: BlogType[],
  siteUrl: string,
) {
  const authorUrl = `${siteUrl}/authors/${author.slug}`
  const authorLabel = author.name || author.slug
  const authorBlogs = allBlogs.filter(blog => matchesAuthor(blog, author.slug))

  const count = authorBlogs.length
  const countLabel = `${count} ${count === 1
    ? 'article'
    : 'articles'}`
  const description = author.description
    ? `${author.description} (${countLabel})`
    : `Author profile for ${authorLabel}. Total published: ${countLabel}.`

  return {
    title: `${authorLabel} (${countLabel})`,
    id: authorUrl,
    link: authorUrl,
    description,
    content: cleanRssHtml(buildAuthorArticlesHtml(author, authorBlogs, countLabel, siteUrl)),
    date: getLatestBlogDate(authorBlogs),
  }
}

/**
 * Generates individual Author Feed (/authors/:slug/rss.xml).
 */
export async function generateAuthorRssFeed(
  event: H3Event,
  authorSlug: string,
  format: FeedFormat = 'rss',
): Promise<string> {
  const config = useRuntimeConfig(event)
  const siteUrl = (config.public.siteUrl).replace(/\/$/, '')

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
  const config = useRuntimeConfig(event)
  const siteUrl = (config.public.siteUrl).replace(/\/$/, '')
  const feedUrl = `${siteUrl}/authors/rss.xml`

  const authors = await getAllAuthors(event)
  const allBlogs = sortBlogsByDateDesc(await getAllBlogs(event))

  const latestDate = getLatestBlogDate(allBlogs)
  if (isCacheFresh(event, latestDate)) {
    setResponseStatus(event, 304)
    return ''
  }

  const feed = new Feed({
    title: 'NodeWave - Editorial Roster & Authors Index',
    description: 'Index of core contributors, technical architects, and their published articles.',
    id: feedUrl,
    link: `${siteUrl}/authors`,
    language: 'en',
    generator: 'Nodewave RSS Engine',
    feedLinks: { rss2: feedUrl },
  })

  for (const author of authors) {
    feed.addItem(createAuthorIndexFeedItem(author, allBlogs, siteUrl))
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
