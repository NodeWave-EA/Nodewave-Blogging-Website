export type LinkPreviewPayload = {
  url: string
  hostname: string
  title: string
  description: string | null
  image: string | null
  favicon: string
  siteName: string
}

const previewCache = reactive<Record<string, LinkPreviewPayload | null>>({})
const pendingRequests = new Map<string, Promise<LinkPreviewPayload | null>>()

export function useLinkPreview() {
  async function fetchPreview(url: string): Promise<LinkPreviewPayload | null> {
    if (!url || !/^https?:\/\//i.test(url))
      return null

    if (url in previewCache)
      return previewCache[url] ?? null

    const existing = pendingRequests.get(url)
    if (existing)
      return existing

    const request = $fetch<LinkPreviewPayload>('/api/link-preview', {
      query: { url },
    })
      .then((data) => {
        previewCache[url] = data
        return data
      })
      .catch(() => {
        previewCache[url] = null
        return null
      })
      .finally(() => {
        pendingRequests.delete(url)
      })

    pendingRequests.set(url, request)
    return request
  }

  return {
    previewCache,
    fetchPreview,
  }
}
