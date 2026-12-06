import type { BlogAuthor, BlogTag, BlogType } from '~/types'

export async function enrichBlog(blog: BlogType): Promise<BlogType> {
  if (!blog)
    return blog

  // Resolve Author
  // Checking if author exists and is a string (slug) before querying
  if (typeof blog.author === 'string') {
    const authorData = await queryCollection('authors')
      .where('slug', '=', blog.author)
      .first() as BlogAuthor | null

    if (authorData) {
      blog.author = authorData
    }
  }

  // Resolve Tags
  if (Array.isArray(blog.tags) && blog.tags.length > 0) {
    const tags = await Promise.all(blog.tags.map(async (slugOrObj: string | BlogTag) => {
      if (typeof slugOrObj !== 'string')
        return slugOrObj

      return await queryCollection('tags')
        .where('slug', '=', slugOrObj)
        .first() as BlogTag | null
    }))

    blog.tags = tags.filter((tag): tag is BlogTag => Boolean(tag))
  }

  return blog
}
