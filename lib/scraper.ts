import { ScrapedMeta } from '@/types'
import { getYouTubeThumbnail } from './utils'

export async function scrapeMetadata(url: string): Promise<ScrapedMeta> {
  try {
    // For YouTube, return thumbnail without fetching
    const ytThumb = getYouTubeThumbnail(url)

    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; SecondBrain/1.0; +https://github.com/second-brain)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(8000),
      redirect: 'follow',
    })

    if (!res.ok) return { image: ytThumb || undefined }

    const html = await res.text()
    const get = (patterns: RegExp[]): string | undefined => {
      for (const pattern of patterns) {
        const match = pattern.exec(html)
        if (match?.[1]?.trim()) return match[1].trim()
      }
    }

    const title = get([
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
      /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
      /<title[^>]*>([^<]+)<\/title>/i,
    ])

    const description = get([
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i,
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
    ])

    const image =
      ytThumb ||
      get([
        /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
        /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
      ])

    const siteName = get([
      /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i,
    ])

    return { title, description, image, siteName }
  } catch {
    return {}
  }
}
