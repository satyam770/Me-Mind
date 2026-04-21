export type ItemType = 'link' | 'note' | 'image' | 'youtube' | 'instagram'

export interface BrainItem {
  id: string
  type: ItemType
  url?: string | null
  title: string
  summary?: string | null
  image?: string | null
  tags: string[]
  raw_content?: string | null
  created_at: string
}

export interface SavePayload {
  input: string
}

export interface AIResult {
  title: string
  summary: string
  tags: string[]
}

export interface ScrapedMeta {
  title?: string
  description?: string
  image?: string
  siteName?: string
}

export interface ApiResponse<T> {
  data?: T
  error?: string
}
