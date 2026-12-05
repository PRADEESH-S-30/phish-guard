import React from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react'

const SEVERITY_STYLE = {
  high: { color: 'var(--phishing)', bg: 'var(--phishing-soft)', Icon: AlertCircle, label: 'HIGH' },
  medium: { color: 'var(--suspicious)', bg: 'var(--suspicious-soft)', Icon: AlertTriangle, label: 'MEDIUM' },
  low: { color: 'var(--accent)', bg: 'var(--accent-soft)', Icon: Info, label: 'LOW' },
  info: { color: 'var(--safe)', bg: 'var(--safe-soft)', Icon: CheckCircle2, label: 'INFO' },
}

export default function WhyFlaggedList({ signals, emptyMessage = 'No suspicious signals triggered. Static features look clean.' }) {
  if (!signals || signals.length === 0) {
    return (
      <div className="alert alert-info" style={{ borderColor: 'rgba(52, 201, 139, 0.4)', background: 'var(--safe-soft)', color: 'var(--text-primary)' }}>
        <CheckCircle2 size={18} style={{ color: 'var(--safe)', flexShrink: 0, marginTop: 2 }} />
        <span>{emptyMessage}</span>
      </div>
    )
  }

  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {signals.map((sig, idx) => {
        const meta = SEVERITY_STYLE[sig.severity] || SEVERITY_STYLE.medium
        const Icon = meta.Icon
        return (
          <li
            key={`${sig.feature}-${idx}`}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 14,
              background: 'var(--input-bg)',
              border: '1px solid var(--glass-border)',
            }}
          >
            <span
              style={{
                padding: 7,
                borderRadius: 10,
                background: meta.bg,
                color: meta.color,
                display: 'inline-flex',
                flexShrink: 0,
              }}
              aria-hidden="true"
            >
              <Icon size={16} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 3 }}>
                <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>{sig.label}</strong>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: meta.bg,
                    color: meta.color,
                  }}
                >
                  {meta.label}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-body)' }}>
                {sig.explanation}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
