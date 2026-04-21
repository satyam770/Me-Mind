'use client'

import { BrainItem } from '@/types'
import ItemCard from './ItemCard'
import EmptyState from './EmptyState'
import SkeletonCard from './SkeletonCard'

interface CardGridProps {
  items: BrainItem[]
  loading: boolean
  saving: boolean
  searchQuery?: string
}

export default function CardGrid({ items, loading, saving, searchQuery }: CardGridProps) {
  if (loading) {
    return (
      <div className="masonry-grid">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="masonry-item">
            <SkeletonCard key={i} index={i} />
          </div>
        ))}
      </div>
    )
  }

  if (items.length === 0 && !saving) {
    return <EmptyState hasSearch={!!searchQuery} />
  }

  return (
    <div className="masonry-grid">
      {/* Saving placeholder card */}
      {saving && (
        <div
          className="masonry-item"
          style={{
            background: 'rgba(255,255,255,0.02)',
            border: '0.5px dashed rgba(255,255,255,0.12)',
            borderRadius: '16px',
            padding: '28px 18px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            minHeight: '140px',
          }}
        >
          <div className="pulse-dot" />
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Claude is processing…
          </span>
        </div>
      )}

      {items.map((item) => (
        <ItemCard key={item.id} item={item} searchQuery={searchQuery} />
      ))}
    </div>
  )
}
