import React from 'react'
import { MoreHorizontal, ArrowUpRight } from 'lucide-react'

export default function HeroCard({
  title = 'Scan Volume',
  subtitle = 'Live telemetry summary',
  label = 'Total Scans',
  value = '0',
  delta = '+0 today',
  className = '',
}) {
  return (
    <div className={`hero-card ${className}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#FFFFFF' }}>{title}</h3>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>{subtitle}</p>
        </div>
        <MoreHorizontal size={18} style={{ color: 'rgba(255,255,255,0.8)', flexShrink: 0 }} aria-hidden="true" />
      </div>

      <div style={{ position: 'relative', zIndex: 1, marginTop: 22 }}>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.15, marginTop: 4 }}>
          {value}
        </div>
      </div>

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 4,
          marginTop: 28,
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        <ArrowUpRight size={16} aria-hidden="true" />
        <span>{delta}</span>
      </div>

      <svg
        className="hero-wave"
        viewBox="0 0 300 110"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,78 C55,90 75,36 130,42 C185,48 205,8 300,14 L300,110 L0,110 Z"
          fill="rgba(255,255,255,0.28)"
        />
        <path
          d="M0,80 C55,92 75,38 130,44 C185,50 205,10 300,16"
          fill="none"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="2"
        />
      </svg>
    </div>
  )
}
