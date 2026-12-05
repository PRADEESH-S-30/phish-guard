import React, { useEffect, useId, useState } from 'react'

export default function RiskGauge({ score, verdict }) {
  const [animatedScore, setAnimatedScore] = useState(0)
  const gradId = useId()

  useEffect(() => {
    const timer = requestAnimationFrame(() => setAnimatedScore(score))
    return () => cancelAnimationFrame(timer)
  }, [score])

  const radius = 56
  const circumference = 2 * Math.PI * radius
  const progress = Math.max(0, Math.min(100, animatedScore)) / 100
  const strokeDashoffset = circumference * (1 - progress)

  const [startColor, endColor, textColor] =
    verdict === 'Safe'
      ? ['#34C98B', '#5EEAD4', 'var(--safe)']
      : verdict === 'Suspicious'
        ? ['#F5A524', '#FBBF24', 'var(--suspicious)']
        : ['#D946EF', '#F0506E', 'var(--phishing)']

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{ position: 'relative', width: 146, height: 146 }}>
        <svg width="146" height="146" viewBox="0 0 146 146" role="img" aria-label={`Risk score ${score} out of 100`}>
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={startColor} />
              <stop offset="100%" stopColor={endColor} />
            </linearGradient>
          </defs>
          <circle
            cx="73"
            cy="73"
            r={radius}
            fill="none"
            stroke="rgba(154, 160, 188, 0.22)"
            strokeWidth="12"
          />
          <circle
            cx="73"
            cy="73"
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 73 73)"
            style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontSize: '2rem', fontWeight: 800, lineHeight: 1, color: textColor }}>
            {score}
          </span>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginTop: 4 }}>
            / 100 RISK
          </span>
        </div>
      </div>
    </div>
  )
}
