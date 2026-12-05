import React from 'react'
import { MoreHorizontal } from 'lucide-react'

const DEFAULT_ITEMS = [
  { label: 'Suspicious Keywords', pct: 35 },
  { label: 'Deep Subdomains', pct: 28 },
  { label: 'Lookalike / Punycode', pct: 24 },
  { label: 'High-Risk TLD', pct: 21 },
  { label: 'No HTTPS', pct: 18 },
  { label: 'Raw IP Host', pct: 14 },
]

export default function TopSignalsCard({
  title = 'Top Risk Signals',
  subtitle = 'Weighted signal prevalence',
  items = DEFAULT_ITEMS,
  className = '',
}) {
  const displayItems = items && items.length > 0 ? items : DEFAULT_ITEMS

  return (
    <div className={`glass-card ${className}`}>
      <div className="card-head">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-subtitle">{subtitle}</p>
        </div>
        <button type="button" className="card-more-btn" aria-label={`${title} options`}>
          <MoreHorizontal size={18} />
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {displayItems.slice(0, 6).map((item, idx) => {
          const fill = idx % 2 === 0 ? 'var(--magenta)' : 'var(--lavender)'
          const pct = Math.max(4, Math.min(100, Math.round(item.pct)))
          return (
            <div
              key={`${item.label}-${idx}`}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(112px, 1.35fr) 1fr 34px',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
              }}
            >
              <span
                style={{
                  color: 'var(--text-body)',
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={item.label}
              >
                {item.label}
              </span>
              <div className="signal-bar-track">
                <div
                  className="signal-bar-fill"
                  style={{ width: `${pct}%`, background: fill }}
                />
              </div>
              <span
                style={{
                  textAlign: 'right',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  fontSize: 12,
                }}
              >
                {pct}%
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
