interface EmptyStateProps {
  hasSearch: boolean
}

export default function EmptyState({ hasSearch }: EmptyStateProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '80px 24px',
        gap: '14px',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: '52px',
          height: '52px',
          borderRadius: '50%',
          border: '0.5px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '20px',
          opacity: 0.4,
        }}
      >
        {hasSearch ? '⌕' : '◯'}
      </div>
      <p
        style={{
          fontSize: '14px',
          color: 'var(--text-muted)',
          lineHeight: 1.7,
          maxWidth: '280px',
        }}
      >
        {hasSearch
          ? 'Nothing matches your search. Try a different keyword or tag.'
          : 'Your second brain is empty.\nPaste a URL or write a thought above.'}
      </p>
      {!hasSearch && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            marginTop: '8px',
            flexWrap: 'wrap',
            justifyContent: 'center',
          }}
        >
          {[
            'youtube.com/watch?v=…',
            'instagram.com/reel/…',
            'any article URL',
            'a quick note',
          ].map((hint) => (
            <span
              key={hint}
              style={{
                fontSize: '11px',
                color: 'var(--text-muted)',
                background: 'rgba(255,255,255,0.04)',
                border: '0.5px solid var(--border)',
                borderRadius: '8px',
                padding: '5px 10px',
                fontFamily: 'monospace',
              }}
            >
              {hint}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
