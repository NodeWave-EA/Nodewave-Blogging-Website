import type { H3Event } from 'h3'
import type { BlogAuthor, BlogCategory, BlogTag, BlogType } from '~/types'

/**
 * Normalizes any string, file path, or ID into a clean, lowercased slug.
 * e.g., "categories/categories/iot.yml" -> "iot"
 */
export function normalizeSlug(input?: string): string {
  if (!input || typeof input !== 'string')
    return ''
  return input
    .trim()
    .split('/')
    .pop()!
    .replace(/\.(yml|yaml|json|md)$/i, '')
    .toLowerCase()
}

/**
 * Checks if a blog category reference matches a target category slug or string.
 */
export function matchesCategory(
  categoryItem: string | BlogCategory | undefined | null,
  targetSlug: string,
): boolean {
  if (!categoryItem || !targetSlug)
    return false

  const normalizedTarget = normalizeSlug(targetSlug)

  if (typeof categoryItem === 'string') {
    return normalizeSlug(categoryItem) === normalizedTarget
  }

  if (typeof categoryItem === 'object') {
    const itemSlug = normalizeSlug(categoryItem.slug || categoryItem.id || categoryItem.stem)
    if (itemSlug && itemSlug === normalizedTarget)
      return true
    if (categoryItem.name && categoryItem.name.toLowerCase() === targetSlug.toLowerCase())
      return true
  }

  return false
}

/**
 * Checks if a blog tag reference matches a target tag slug or string.
 */
export function matchesTag(
  tagItem: string | BlogTag | undefined | null,
  targetSlug: string,
): boolean {
  if (!tagItem || !targetSlug)
    return false

  const normalizedTarget = normalizeSlug(targetSlug)

  if (typeof tagItem === 'string') {
    return normalizeSlug(tagItem) === normalizedTarget
  }

  if (typeof tagItem === 'object') {
    const itemSlug = normalizeSlug(tagItem.slug || tagItem.id || tagItem.stem)
    if (itemSlug && itemSlug === normalizedTarget)
      return true
    if (tagItem.name && tagItem.name.toLowerCase() === targetSlug.toLowerCase())
      return true
  }

  return false
}

function matchesAuthorSlug(author: BlogAuthor, targetSlug: string): boolean {
  return normalizeSlug(author.slug) === targetSlug
    || normalizeSlug(author.id) === targetSlug
    || normalizeSlug(author.stem) === targetSlug
}

function resolveAuthorReference(
  authorRef: BlogType['author'],
  allAuthors: BlogAuthor[],
): BlogType['author'] {
  if (!authorRef)
    return authorRef

  if (typeof authorRef === 'string') {
    const authorSlug = normalizeSlug(authorRef)
    return allAuthors.find(a => matchesAuthorSlug(a, authorSlug)) ?? authorRef
  }

  if (typeof authorRef === 'object' && authorRef.slug) {
    const authorSlug = normalizeSlug(authorRef.slug)
    const matched = allAuthors.find(a => normalizeSlug(a.slug) === authorSlug)
    return matched
      ? {
          ...matched,
          ...authorRef,
        }
      : authorRef
  }

  return authorRef
}

function buildFallbackTag(rawItem: string, slug: string): BlogTag {
  const formattedName = slug
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase())

  return {
    id: `tags/${slug}.yml`,
    name: formattedName || rawItem,
    slug,
    description: `Articles tagged with #${formattedName || rawItem}`,
    icon: 'i-heroicons-tag',
    color: '#64748b',
    extension: 'yml',
    stem: `tags/${slug}`,
    meta: {},
  } as BlogTag
}

function resolveSingleTag(item: string | BlogTag, allTags: BlogTag[]): BlogTag | null {
  if (!item)
    return null

  if (typeof item === 'object') {
    const itemSlug = normalizeSlug(item.slug || item.id || item.stem)
    const matched = allTags.find(t => normalizeSlug(t.slug) === itemSlug)
    return matched
      ? {
          ...matched,
          ...item,
        }
      : item
  }

  if (typeof item === 'string') {
    const itemSlug = normalizeSlug(item)
    const matched = allTags.find(
      t => normalizeSlug(t.slug) === itemSlug
        || normalizeSlug(t.id) === itemSlug
        || normalizeSlug(t.stem) === itemSlug,
    )
    return matched ?? buildFallbackTag(item, itemSlug)
  }

  return null
}

function resolveBlogTags(rawTags: unknown, allTags: BlogTag[]): BlogTag[] {
  if (!rawTags)
    return []

  const items = Array.isArray(rawTags)
    ? rawTags
    : [rawTags]
  return items
    .map(item => resolveSingleTag(item as string | BlogTag, allTags))
    .filter((tag): tag is BlogTag => Boolean(tag))
}

/**
 * Enriches a blog entry by resolving its relational data (Author, Categories, Tags)
 * from their respective Nuxt Content collections using the backend runtime context.
 */
export async function enrichBlog(event: H3Event, blog: BlogType): Promise<BlogType> {
  if (!blog)
    return blog

  const [allAuthors, allTags] = await Promise.all([
    getAllAuthors(event).catch(() => [] as BlogAuthor[]),
    getAllTags(event).catch(() => [] as BlogTag[]),
  ])

  blog.author = resolveAuthorReference(blog.author, allAuthors)
  const rawTags = blog.tags || (blog as Record<string, unknown>).tag
  blog.tags = resolveBlogTags(rawTags, allTags)

  return blog
}

/**
 * Fetches all blogs from the collection, filters for published and non-draft entries,
 * orders them by date in descending order, and enriches each blog with additional data.
 */
export async function getAllBlogs(event: H3Event): Promise<BlogType[]> {
  const blogs = (await queryCollection(event, 'blogs')
    .where('published', '=', true)
    .where('draft', '=', false)
    .order('date', 'DESC')
    .all()) as BlogType[]

  return Promise.all(blogs.map(blog => enrichBlog(event, blog)))
}

/**
 * Fetches all indexed authors.
 */
export async function getAllAuthors(event: H3Event): Promise<BlogAuthor[]> {
  return (await queryCollection(event, 'authors').all()) as BlogAuthor[]
}

/**
 * Fetches all indexed categories.
 */
export async function getAllCategories(event: H3Event): Promise<BlogCategory[]> {
  return (await queryCollection(event, 'categories').all()) as BlogCategory[]
}

/**
 * Fetches all indexed tags.
 */
export async function getAllTags(event: H3Event): Promise<BlogTag[]> {
  return (await queryCollection(event, 'tags').all()) as BlogTag[]
}
