import { ItemType } from '@/types'

export function detectType(input: string): ItemType {
  const lower = input.toLowerCase().trim()
  if (/youtube\.com|youtu\.be/.test(lower)) return 'youtube'
  if (/instagram\.com\/(reel|p|tv)\//.test(lower)) return 'instagram'
  if (/^https?:\/\//.test(lower)) return 'link'
  return 'note'
}

export function isURL(input: string): boolean {
  return /^https?:\/\//.test(input.trim())
}

export function getYouTubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/)
  return match ? match[1] : null
}

export function getYouTubeThumbnail(url: string): string | null {
  const id = getYouTubeId(url)
  return id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : null
}

export function formatDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function truncate(str: string, len: number): string {
  return str.length > len ? str.slice(0, len) + '…' : str
}
