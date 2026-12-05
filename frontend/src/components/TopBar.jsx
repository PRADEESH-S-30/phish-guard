import React, { useState } from 'react'
import { Search, Clock, Bell, HelpCircle, Sun, Moon } from 'lucide-react'

export default function TopBar({
  onSearchHistory,
  onNavigate,
  phishingCount = 0,
  theme,
  onToggleTheme,
}) {
  const [query, setQuery] = useState('')

  function handleSubmit(e) {
    e.preventDefault()
    onSearchHistory(query)
  }

  return (
    <header className="topbar">
      <form className="topbar-search" onSubmit={handleSubmit} role="search">
        <Search size={17} strokeWidth={1.75} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        <input
          type="search"
          placeholder="Search scan history..."
          aria-label="Search scan history"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>

      <div className="topbar-actions">
        <button
          type="button"
          className="icon-pill-btn"
          aria-label="Open Scan History"
          title="Scan History"
          onClick={() => onNavigate('history')}
        >
          <Clock size={18} strokeWidth={1.75} />
        </button>

        <button
          type="button"
          className="icon-pill-btn"
          aria-label={`Phishing alerts (${phishingCount})`}
          title="View flagged scans"
          onClick={() => onNavigate('history')}
        >
          <Bell size={18} strokeWidth={1.75} />
          {phishingCount > 0 && <span className="icon-badge">{phishingCount > 99 ? '99+' : phishingCount}</span>}
        </button>

        <button
          type="button"
          className="icon-pill-btn"
          aria-label="Help and About"
          title="About PhishGuard"
          onClick={() => onNavigate('about')}
        >
          <HelpCircle size={18} strokeWidth={1.75} />
        </button>

        <button
          type="button"
          className="icon-pill-btn"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title="Toggle Light/Dark theme"
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? <Sun size={18} strokeWidth={1.75} /> : <Moon size={18} strokeWidth={1.75} />}
        </button>

        <div className="avatar-circle" title="SOC Analyst" aria-label="SOC Analyst profile">
          SOC
        </div>
      </div>
    </header>
  )
}
