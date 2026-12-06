import { setResponseStatus } from 'h3'
import { getAllBlogs, getAllCategories } from '~~/server/utils/content'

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

/**
 * Generates individual Category Feed (/categories/:slug/rss.xml).
 */
export async function generateCategoryRssFeed(
  event: H3Event,
  categorySlug: string,
  format: FeedFormat = 'rss',
): Promise<string> {
  const siteUrl = getSiteUrl(event)

  const categories = await getAllCategories(event)
  const category = categories.find(c => c.slug === categorySlug)
  const catName = category?.name || categorySlug

  return generateBlogRssFeed(event, {
    feedPath: `/categories/${categorySlug}/rss.xml`,
    titleSuffix: `Category: ${catName}`,
    description: category?.description || `Technical articles and development guides under the ${catName} category on NodeWave.`,
    format,
    relatedFeeds: [
      { rel: 'up', href: `${siteUrl}/categories/rss.xml`, title: 'Categories Roster Feed' },
      { rel: 'up', href: `${siteUrl}/rss.xml`, title: 'Master Root Feed' },
    ],
    filterFn: post => post.category === categorySlug,
  })
}

/**
 * Generates Categories Feed Index (/categories/rss.xml).
 */
export async function generateCategoriesRssFeed(
  event: H3Event,
  format: FeedFormat = 'rss',
  extraRelatedFeeds: RelatedFeedLink[] = [],
): Promise<string> {
  const siteUrl = getSiteUrl(event)
  const feedUrl = `${siteUrl}/categories/rss.xml`

  const categories = await getAllCategories(event)
  const allBlogs = sortBlogsByDateDesc(await getAllBlogs(event))

  const latestDate = getLatestBlogDate(allBlogs)
  if (isCacheFresh(event, latestDate)) {
    setResponseStatus(event, 304)
    return ''
  }

  const feed = createRssFeed({
    title: 'NodeWave - Categories & Domains Index',
    description: 'Index of structured technical categories and architectural domains.',
    feedUrl,
    link: `${siteUrl}/categories`,
    siteUrl,
  })

  for (const category of categories) {
    const categoryLabel = category.name || category.slug
    const categoryBlogs = allBlogs.filter(blog => blog.category === category.slug)
    const countLabel = formatArticleCount(categoryBlogs.length)

    feed.addItem(buildTaxonomyIndexFeedItem({
      slug: category.slug,
      displayName: categoryLabel,
      basePath: '/categories',
      blogs: categoryBlogs,
      siteUrl,
      summaryHtml: escapeXml(category.description || `Technical articles under ${categoryLabel}.`),
      listHeading: `Articles in ${escapeXml(categoryLabel)}`,
      description: category.description
        ? `${category.description} (${countLabel})`
        : `Category overview for ${categoryLabel}. Contains ${countLabel}.`,
    }))
  }

  const categoryRelatedFeeds: RelatedFeedLink[] = categories.map(cat => ({
    rel: 'related',
    href: `${siteUrl}/categories/${cat.slug}/rss.xml`,
    title: `${cat.name} Category Feed`,
  }))

  const allRelatedFeeds: RelatedFeedLink[] = [
    { rel: 'up', href: `${siteUrl}/rss.xml`, title: 'Master Root Feed' },
    ...categoryRelatedFeeds,
    ...extraRelatedFeeds,
  ]

  return renderFeedResponse(event, feed, latestDate, feedUrl, format, allRelatedFeeds, siteUrl)
}
