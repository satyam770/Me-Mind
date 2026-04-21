import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { scrapeMetadata } from '@/lib/scraper'
import { processWithClaude } from '@/lib/claude'
import { detectType, isURL } from '@/lib/utils'

export const maxDuration = 30

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { input } = body as { input: string }

    if (!input?.trim()) {
      return NextResponse.json({ error: 'Input is required' }, { status: 400 })
    }

    const trimmed = input.trim()
    const type = detectType(trimmed)
    const isLink = isURL(trimmed)

    // 1. Scrape metadata if URL
    const meta = isLink ? await scrapeMetadata(trimmed) : {}

    // 2. Process with Claude AI
    const ai = await processWithClaude(type, meta, isLink ? undefined : trimmed)

    // 3. Store in Supabase
    const { data, error } = await supabase
      .from('brain_items')
      .insert({
        type,
        url: isLink ? trimmed : null,
        title: ai.title,
        summary: ai.summary,
        tags: ai.tags,
        image: (meta as { image?: string }).image || null,
        raw_content: isLink ? null : trimmed,
      })
      .select()
      .single()

    if (error) {
      console.error('[Supabase] Insert error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ item: data }, { status: 201 })
  } catch (err) {
    console.error('[/api/save] Unexpected error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
