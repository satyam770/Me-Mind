'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { BrainItem, ItemType } from '@/types'
import AddBar from '@/components/AddBar'
import CardGrid from '@/components/CardGrid'
import TopBar from '@/components/TopBar'

const FILTERS: { label: string; value: ItemType | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'YouTube', value: 'youtube' },
  { label: 'Articles', value: 'link' },
  { label: 'Reels', value: 'instagram' },
  { label: 'Notes', value: 'note' },
]

export default function HomePage() {
  const [items, setItems] = useState<BrainItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [filter, setFilter] = useState<ItemType | 'all'>('all')
  const [search, setSearch] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchItems = useCallback(async () => {
    try {
      const url =
        searchQuery.trim()
          ? `/api/search?q=${encodeURIComponent(searchQuery.trim())}`
          : '/api/items'
      const res = await fetch(url)
      const json = await res.json()
      setItems(json.items ?? [])
    } catch (err) {
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [searchQuery])

  useEffect(() => { fetchItems() }, [fetchItems])

  // Debounced search
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      setSearchQuery(search)
    }, 350)
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current) }
  }, [search])

  const handleSave = async (input: string) => {
    setSaving(true)
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input }),
      })
      if (res.ok) {
        await fetchItems()
      }
    } catch (err) {
      console.error('Save error:', err)
    } finally {
      setSaving(false)
    }
  }

  const filteredItems =
    filter === 'all' ? items : items.filter((i) => i.type === filter)

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <TopBar
        itemCount={items.length}
        search={search}
        onSearch={setSearch}
      />

      <main className="max-w-[1400px] mx-auto px-5 pt-6 pb-20">
        {/* Add bar */}
        <div className="mb-7">
          <AddBar onSave={handleSave} saving={saving} />
        </div>

        {/* Filter row */}
        <div className="flex flex-wrap gap-2 mb-7">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`tag-pill text-xs py-1.5 px-4 ${filter === f.value ? 'active' : ''}`}
            >
              {f.label}
            </button>
          ))}
          {filteredItems.length > 0 && (
            <span className="ml-auto text-xs self-center" style={{ color: 'var(--text-muted)' }}>
              {filteredItems.length} item{filteredItems.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Grid */}
        <CardGrid
          items={filteredItems}
          loading={loading}
          saving={saving}
          searchQuery={searchQuery}
        />
      </main>
    </div>
  )
}
