import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export const revalidate = 0

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim()

  if (!q) {
    return NextResponse.json({ items: [] })
  }

  try {
    const lower = q.toLowerCase()

    const { data, error } = await supabase
      .from('brain_items')
      .select('*')
      .or(
        `title.ilike.%${lower}%,summary.ilike.%${lower}%,tags.cs.{${lower}},raw_content.ilike.%${lower}%`
      )
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ items: data ?? [] })
  } catch (err) {
    console.error('[/api/search]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
