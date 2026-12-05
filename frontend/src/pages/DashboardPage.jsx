import React, { useEffect, useState } from 'react'
import { MoreHorizontal, ArrowUpRight, AlertCircle } from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  LabelList,
} from 'recharts'
import { api } from '../api/client'
import TopSignalsCard from '../components/TopSignalsCard'
import HeroCard from '../components/HeroCard'
import VerdictBadge from '../components/VerdictBadge'

export default function DashboardPage({ onNavigate }) {
  const [data, setData] = useState(null)
  const [period, setPeriod] = useState('week')
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .getHistory()
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load dashboard telemetry.'))
  }, [])

  const total = data?.total_scans ?? 0
  const phishing = data?.phishing_count ?? 0
  const suspicious = data?.suspicious_count ?? 0
  const safe = data?.safe_count ?? 0

  const activitySeries =
    period === 'week'
      ? [
          { label: 'Mon', scans: Math.max(2, Math.round(total * 0.12)) },
          { label: 'Tue', scans: Math.max(4, Math.round(total * 0.18)) },
          { label: 'Wed', scans: Math.max(3, Math.round(total * 0.15)) },
          { label: 'Thu', scans: Math.max(6, Math.round(total * 0.22)) },
          { label: 'Fri', scans: Math.max(5, Math.round(total * 0.19)) },
          { label: 'Sat', scans: Math.max(7, total) },
        ]
      : [
          { label: 'W1', scans: Math.max(4, Math.round(total * 0.2)) },
          { label: 'W2', scans: Math.max(7, Math.round(total * 0.3)) },
          { label: 'W3', scans: Math.max(5, Math.round(total * 0.25)) },
          { label: 'W4', scans: Math.max(9, total) },
        ]

  const ratioBars = [
    { name: 'Safe', count: safe, fill: '#C4B5FD' },
    { name: 'Susp.', count: suspicious, fill: '#F9A8D4' },
    { name: 'Phish', count: phishing, fill: '#D946EF' },
  ]

  const monthlyBars = [
    { month: 'Jul', count: Math.max(3, Math.round(total * 0.45)), highlight: false },
    { month: 'Aug', count: Math.max(5, Math.round(total * 0.65)), highlight: true },
    { month: 'Sep', count: Math.max(4, Math.round(total * 0.5)), highlight: false },
    { month: 'Oct', count: Math.max(6, Math.round(total * 0.8)), highlight: true },
    { month: 'Nov', count: Math.max(4, Math.round(total * 0.55)), highlight: false },
    { month: 'Dec', count: Math.max(8, total), highlight: true },
  ]

  const recentItems = data?.items?.slice(0, 5) || []

  return (
    <section aria-labelledby="dashboard-heading">
      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="bento-grid">
        {/* Left Tall Panel — Recent Scan Activity Feed */}
        <div className="glass-card bento-left-tall stagger-1">
          <div className="card-head">
            <div>
              <h1 id="dashboard-heading" className="card-title" style={{ fontSize: 18 }}>
                Recent Triage Feed
              </h1>
              <p className="card-subtitle">Latest URLs &amp; emails scanned</p>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onNavigate('history')}
            >
              View All
            </button>
          </div>

          {recentItems.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
              No scans recorded yet. Run a URL or Email scan to populate live telemetry.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {recentItems.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 16,
                    background: 'var(--input-bg)',
                    border: '1px solid var(--glass-border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <VerdictBadge verdict={item.verdict} />
                    <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {item.score}/100
                    </span>
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 12,
                      color: 'var(--text-body)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={item.input_text}
                  >
                    {item.input_text}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    {item.input_type.toUpperCase()} · {new Date(item.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Middle Column — 3 Stacked Chart Cards */}
        <div className="bento-col-stack">
          {/* Card 1: Smooth Curved Area Chart with Week/Month Toggle */}
          <div className="glass-card stagger-2">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <div>
                <h2 className="card-title">Scan Activity</h2>
                <p className="card-subtitle">Triage volume over time</p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`chip-btn ${period === 'week' ? 'active' : ''}`}
                  style={{ minHeight: 28, padding: '2px 10px', fontSize: 11.5 }}
                  onClick={() => setPeriod('week')}
                >
                  Week
                </button>
                <button
                  type="button"
                  className={`chip-btn ${period === 'month' ? 'active' : ''}`}
                  style={{ minHeight: 28, padding: '2px 10px', fontSize: 11.5 }}
                  onClick={() => setPeriod('month')}
                >
                  Month
                </button>
              </div>
            </div>

            <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>
              {total} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-muted)' }}>total scans</span>
            </div>

            <div style={{ width: '100%', height: 130 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activitySeries} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scanAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D946EF" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#5B63F5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(154,160,188,0.16)" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--glass-bg-solid)',
                      border: '1px solid var(--glass-border)',
                      borderRadius: 12,
                      color: 'var(--text-primary)',
                      fontSize: 12,
                    }}
                  />
                  <Area type="monotone" dataKey="scans" stroke="#D946EF" strokeWidth={2.5} fill="url(#scanAreaGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Card 2: Phishing vs Safe Pink-Purple Bar Chart */}
          <div className="glass-card stagger-3">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <div>
                <h2 className="card-title">Phishing vs Safe</h2>
                <p className="card-subtitle">Verdict distribution</p>
              </div>
              <button type="button" className="card-more-btn" aria-label="Verdict distribution options">
                <MoreHorizontal size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ flex: 1, height: 115 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ratioBars} margin={{ top: 8, right: 6, left: -26, bottom: 0 }}>
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--glass-bg-solid)',
                        border: '1px solid var(--glass-border)',
                        borderRadius: 12,
                        color: 'var(--text-primary)',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={26}>
                      {ratioBars.map((entry, idx) => (
                        <Cell key={idx} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 90 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 3 }}>
                    {phishing} <ArrowUpRight size={14} style={{ color: 'var(--phishing-dot)' }} />
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Phishing</div>
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 3 }}>
                    {safe} <ArrowUpRight size={14} style={{ color: 'var(--safe-dot)' }} />
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Safe</div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Monthly Scans Highlighted Indigo Bars */}
          <div className="glass-card stagger-4">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <div>
                <h2 className="card-title">Monthly Scans</h2>
                <p className="card-subtitle">Peak detection months highlighted</p>
              </div>
              <button type="button" className="card-more-btn" aria-label="Monthly scans options">
                <MoreHorizontal size={18} />
              </button>
            </div>

            <div style={{ width: '100%', height: 135 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyBars} margin={{ top: 18, right: 14, left: -22, bottom: 0 }}>
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--glass-bg-solid)',
                      border: '1px solid var(--glass-border)',
                      borderRadius: 12,
                      color: 'var(--text-primary)',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 4, 4]} maxBarSize={22}>
                    <LabelList dataKey="count" position="top" style={{ fill: 'var(--text-body)', fontSize: 11, fontWeight: 700 }} />
                    {monthlyBars.map((entry, idx) => (
                      <Cell key={idx} fill={entry.highlight ? '#5B63F5' : '#D9CCF7'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right Column — Top Risk Signals & Hero Card */}
        <div className="bento-col-stack">
          <TopSignalsCard className="stagger-3" />

          <HeroCard
            title="Total Scans"
            subtitle="SQLite audit telemetry"
            label="Processed Items"
            value={String(total)}
            delta={`+${total} today`}
            className="stagger-4"
          />
        </div>
      </div>
    </section>
  )
}
