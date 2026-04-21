'use client'

import { useState, useRef } from 'react'

interface AddBarProps {
  onSave: (input: string) => Promise<void>
  saving: boolean
}

export default function AddBar({ onSave, saving }: AddBarProps) {
  const [input, setInput] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleSave = async () => {
    const val = input.trim()
    if (!val || saving) return
    setInput('')
    await onSave(val)
    inputRef.current?.focus()
  }

  const isURL = /^https?:\/\//.test(input.trim())
  const hint = input.trim()
    ? isURL
      ? '🔗 Link detected — AI will extract & tag'
      : '📝 Note — AI will summarize & tag'
    : null

  return (
    <div className="w-full">
      <div className="flex gap-2.5 items-center">
        <div className="relative flex-1">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            placeholder="Paste a URL or write a thought… (Enter to save)"
            disabled={saving}
            className="w-full text-sm outline-none disabled:opacity-50"
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '0.5px solid var(--border-hover)',
              borderRadius: '14px',
              padding: '13px 18px',
              color: 'var(--text-primary)',
              fontFamily: 'inherit',
              transition: 'border-color 0.2s, background 0.2s',
            }}
            onFocus={(e) => {
              e.target.style.borderColor = 'var(--border-focus)'
              e.target.style.background = 'rgba(255,255,255,0.06)'
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'var(--border-hover)'
              e.target.style.background = 'rgba(255,255,255,0.04)'
            }}
          />
          {hint && (
            <span
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs pointer-events-none hidden sm:block"
              style={{ color: 'var(--text-muted)' }}
            >
              {hint}
            </span>
          )}
        </div>

        <button
          onClick={handleSave}
          disabled={!input.trim() || saving}
          className="shrink-0 text-sm font-medium transition-all disabled:opacity-30"
          style={{
            background: saving ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.93)',
            color: '#0a0a0a',
            border: 'none',
            borderRadius: '12px',
            padding: '13px 22px',
            fontFamily: 'inherit',
            cursor: input.trim() && !saving ? 'pointer' : 'not-allowed',
          }}
          onMouseEnter={(e) => {
            if (!saving && input.trim())
              (e.target as HTMLButtonElement).style.background = '#ffffff'
          }}
          onMouseLeave={(e) => {
            ;(e.target as HTMLButtonElement).style.background = saving
              ? 'rgba(255,255,255,0.7)'
              : 'rgba(255,255,255,0.93)'
          }}
        >
          {saving ? (
            <span className="flex items-center gap-2">
              <span className="pulse-dot" />
              Saving
            </span>
          ) : (
            'Save'
          )}
        </button>
      </div>
    </div>
  )
}
