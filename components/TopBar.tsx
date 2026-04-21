'use client'

interface TopBarProps {
  itemCount: number
  search: string
  onSearch: (v: string) => void
}

export default function TopBar({ itemCount, search, onSearch }: TopBarProps) {
  return (
    <header
      className="sticky top-0 z-50 flex items-center justify-between px-5 py-3.5"
      style={{
        background: 'rgba(10,10,10,0.85)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderBottom: '0.5px solid var(--border)',
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-3">
        <span
          className="text-base font-medium tracking-tight select-none"
          style={{ color: 'var(--text-primary)', letterSpacing: '-0.3px' }}
        >
          mind
          <span style={{ color: 'var(--text-muted)' }}>.</span>
        </span>
        <span
          className="text-xs hidden sm:block"
          style={{ color: 'var(--text-muted)' }}
        >
          {itemCount > 0 ? `${itemCount} saved` : ''}
        </span>
      </div>

      {/* Search */}
      <div className="relative flex-1 max-w-sm mx-4">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          width="13"
          height="13"
          viewBox="0 0 13 13"
          fill="none"
        >
          <circle cx="5.5" cy="5.5" r="4.5" stroke="rgba(255,255,255,0.3)" strokeWidth="1.2" />
          <path d="M9 9L11.5 11.5" stroke="rgba(255,255,255,0.3)" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
        <input
          type="text"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search everything…"
          className="w-full text-sm outline-none"
          style={{
            background: 'rgba(255,255,255,0.05)',
            border: '0.5px solid var(--border)',
            borderRadius: '20px',
            padding: '7px 14px 7px 32px',
            color: 'var(--text-primary)',
            fontFamily: 'inherit',
            transition: 'border-color 0.15s',
          }}
          onFocus={(e) => (e.target.style.borderColor = 'var(--border-focus)')}
          onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}
        />
        {search && (
          <button
            onClick={() => onSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs"
            style={{ color: 'var(--text-muted)' }}
          >
            ✕
          </button>
        )}
      </div>

      {/* Right side placeholder */}
      <div className="w-16 flex justify-end">
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium select-none"
          style={{
            background: 'rgba(29,158,117,0.2)',
            color: 'rgba(100,220,170,0.9)',
            border: '0.5px solid rgba(29,158,117,0.3)',
          }}
        >
          S
        </div>
      </div>
    </header>
  )
}
