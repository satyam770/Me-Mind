'use client'

import { useState } from 'react'
import { BrainItem } from '@/types'
import { formatDate } from '@/lib/utils'

const TYPE_ICONS: Record<string, string> = {
  youtube: '▶',
  instagram: '◈',
  link: '↗',
  note: '✦',
  image: '⊡',
}

const TYPE_COLORS: Record<string, string> = {
  youtube: 'rgba(255,80,80,0.8)',
  instagram: 'rgba(200,100,220,0.8)',
  link: 'rgba(80,160,255,0.8)',
  note: 'rgba(255,200,80,0.8)',
  image: 'rgba(80,220,160,0.8)',
}

interface ItemCardProps {
  item: BrainItem
  searchQuery?: string
}

function highlight(text: string, query: string): string {
  if (!query.trim()) return text
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.replace(
    new RegExp(`(${escaped})`, 'gi'),
    '<mark style="background:rgba(29,158,117,0.25);color:rgba(100,220,160,0.95);border-radius:2px;padding:0 1px;">$1</mark>'
  )
}

export default function ItemCard({ item, searchQuery = '' }: ItemCardProps) {
  const [imgError, setImgError] = useState(false)
  const isNote = item.type === 'note'
  const showImage = item.image && !imgError && !isNote

  const handleClick = () => {
    if (item.url) window.open(item.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div
      onClick={handleClick}
      className="masonry-item card-enter group relative"
      style={{
        background: 'var(--bg-card)',
        border: '0.5px solid var(--border)',
        borderRadius: '16px',
        overflow: 'hidden',
        cursor: item.url ? 'pointer' : 'default',
        transition: 'border-color 0.2s, background 0.2s, transform 0.2s',
      }}
      onMouseEnter={(e) => {
        const el = e.currentTarget as HTMLElement
        el.style.borderColor = 'var(--border-hover)'
        el.style.background = 'var(--bg-hover)'
        if (item.url) el.style.transform = 'translateY(-2px)'
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLElement
        el.style.borderColor = 'var(--border)'
        el.style.background = 'var(--bg-card)'
        el.style.transform = 'translateY(0)'
      }}
    >
      {/* Image */}
      {showImage && (
        <div style={{ position: 'relative', overflow: 'hidden' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.image!}
            alt={item.title}
            onError={() => setImgError(true)}
            style={{
              width: '100%',
              aspectRatio: item.type === 'youtube' ? '16/9' : 'auto',
              maxHeight: '200px',
              objectFit: 'cover',
              display: 'block',
              transition: 'transform 0.4s ease',
            }}
            onMouseEnter={(e) =>
              ((e.target as HTMLImageElement).style.transform = 'scale(1.04)')
            }
            onMouseLeave={(e) =>
              ((e.target as HTMLImageElement).style.transform = 'scale(1)')
            }
          />
          {/* Type badge overlay on image */}
          <span
            style={{
              position: 'absolute',
              top: '8px',
              left: '8px',
              background: 'rgba(0,0,0,0.65)',
              backdropFilter: 'blur(8px)',
              borderRadius: '6px',
              padding: '3px 7px',
              fontSize: '10px',
              color: TYPE_COLORS[item.type] || 'rgba(255,255,255,0.7)',
              fontWeight: 500,
              letterSpacing: '0.3px',
            }}
          >
            {TYPE_ICONS[item.type]} {item.type}
          </span>
        </div>
      )}

      {/* Body */}
      <div style={{ padding: isNote ? '16px' : '12px 14px 14px' }}>
        {/* Type label (no image) */}
        {!showImage && (
          <div
            style={{
              fontSize: '10px',
              color: TYPE_COLORS[item.type] || 'var(--text-muted)',
              marginBottom: '6px',
              fontWeight: 500,
              letterSpacing: '0.3px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <span>{TYPE_ICONS[item.type]}</span>
            <span style={{ textTransform: 'uppercase' }}>{item.type}</span>
          </div>
        )}

        {/* Title */}
        <h3
          style={{
            fontSize: isNote ? '13px' : '13px',
            fontWeight: isNote ? 400 : 500,
            color: 'var(--text-primary)',
            lineHeight: isNote ? '1.6' : '1.45',
            marginBottom: item.summary && !isNote ? '6px' : '0',
            fontStyle: isNote ? 'italic' : 'normal',
          }}
          dangerouslySetInnerHTML={{
            __html: highlight(item.title, searchQuery),
          }}
        />

        {/* Summary (non-notes only) */}
        {item.summary && !isNote && (
          <p
            style={{
              fontSize: '11.5px',
              color: 'var(--text-secondary)',
              lineHeight: '1.55',
              marginBottom: '10px',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
            dangerouslySetInnerHTML={{
              __html: highlight(item.summary, searchQuery),
            }}
          />
        )}

        {/* Tags */}
        {item.tags?.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '5px',
              marginTop: isNote ? '12px' : '0',
            }}
          >
            {item.tags.slice(0, 5).map((tag) => (
              <span
                key={tag}
                className="tag-pill"
                style={
                  searchQuery &&
                  tag.toLowerCase().includes(searchQuery.toLowerCase())
                    ? {
                        background: 'rgba(29,158,117,0.15)',
                        borderColor: 'rgba(29,158,117,0.35)',
                        color: 'rgba(100,220,170,0.9)',
                      }
                    : {}
                }
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Date */}
        <div
          style={{
            fontSize: '10px',
            color: 'var(--text-muted)',
            marginTop: '10px',
          }}
        >
          {formatDate(item.created_at)}
        </div>
      </div>
    </div>
  )
}
