import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export const revalidate = 0

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('brain_items')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ items: data ?? [] })
  } catch (err) {
    console.error('[/api/items]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
