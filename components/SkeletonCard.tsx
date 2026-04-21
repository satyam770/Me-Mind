interface SkeletonCardProps {
  index: number
}

const HEIGHTS = [120, 180, 140, 200, 160, 130, 170, 150]

export default function SkeletonCard({ index }: SkeletonCardProps) {
  const hasImage = index % 3 !== 0
  const h = HEIGHTS[index % HEIGHTS.length]

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '0.5px solid var(--border)',
        borderRadius: '16px',
        overflow: 'hidden',
        animation: `fadeIn 0.3s ease ${index * 0.05}s both`,
      }}
    >
      {hasImage && (
        <div
          style={{
            height: `${h}px`,
            background: 'rgba(255,255,255,0.04)',
            animation: 'shimmer 1.8s ease-in-out infinite',
          }}
        />
      )}
      <div style={{ padding: '12px 14px 14px' }}>
        <div
          style={{
            height: '8px',
            width: '40%',
            background: 'rgba(255,255,255,0.05)',
            borderRadius: '4px',
            marginBottom: '10px',
          }}
        />
        <div
          style={{
            height: '11px',
            width: '90%',
            background: 'rgba(255,255,255,0.06)',
            borderRadius: '4px',
            marginBottom: '6px',
          }}
        />
        <div
          style={{
            height: '11px',
            width: '70%',
            background: 'rgba(255,255,255,0.04)',
            borderRadius: '4px',
            marginBottom: '12px',
          }}
        />
        <div style={{ display: 'flex', gap: '5px' }}>
          {[40, 55, 45].map((w, i) => (
            <div
              key={i}
              style={{
                height: '18px',
                width: `${w}px`,
                background: 'rgba(255,255,255,0.04)',
                borderRadius: '99px',
              }}
            />
          ))}
        </div>
      </div>
      <style>{`
        @keyframes shimmer {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 0.9; }
        }
      `}</style>
    </div>
  )
}
