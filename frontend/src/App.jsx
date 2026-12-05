import React, { useEffect, useState } from 'react'
import Sidebar, { MobileNav } from './components/Sidebar'
import TopBar from './components/TopBar'
import UrlScannerPage from './pages/UrlScannerPage'
import EmailAnalyzerPage from './pages/EmailAnalyzerPage'
import DashboardPage from './pages/DashboardPage'
import ModelLabPage from './pages/ModelLabPage'
import HistoryPage from './pages/HistoryPage'
import AboutPage from './pages/AboutPage'
import { api } from './api/client'
import { X } from 'lucide-react'

export default function App() {
  const [activePage, setActivePage] = useState('scan')
  const [theme, setTheme] = useState('light')
  const [historySearch, setHistorySearch] = useState('')
  const [phishingCount, setPhishingCount] = useState(0)
  const [defaultWhois, setDefaultWhois] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  function refreshCounts() {
    api
      .getHistory()
      .then((res) => setPhishingCount(res.phishing_count || 0))
      .catch(() => {})
  }

  useEffect(() => {
    refreshCounts()
  }, [])

  function toggleTheme() {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  function handleSearchHistory(query) {
    setHistorySearch(query)
    setActivePage('history')
  }

  return (
    <div className="bg-stage">
      <div className="bg-blob bg-blob-1" aria-hidden="true" />
      <div className="bg-blob bg-blob-2" aria-hidden="true" />
      <div className="bg-blob bg-blob-3" aria-hidden="true" />

      <div className="app-shell">
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <div className="shell-content">
          <TopBar
            onSearchHistory={handleSearchHistory}
            onNavigate={setActivePage}
            phishingCount={phishingCount}
            theme={theme}
            onToggleTheme={toggleTheme}
          />

          <main className="main-area">
            {activePage === 'scan' && (
              <UrlScannerPage defaultWhois={defaultWhois} onScanComplete={refreshCounts} />
            )}
            {activePage === 'email' && <EmailAnalyzerPage onScanComplete={refreshCounts} />}
            {activePage === 'dashboard' && <DashboardPage onNavigate={setActivePage} />}
            {activePage === 'model-lab' && <ModelLabPage />}
            {activePage === 'history' && (
              <HistoryPage initialSearch={historySearch} onHistoryChanged={refreshCounts} />
            )}
            {activePage === 'about' && <AboutPage />}
          </main>
        </div>
      </div>

      <MobileNav activePage={activePage} onNavigate={setActivePage} />

      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(20, 22, 43, 0.45)',
            backdropFilter: 'blur(6px)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
            zIndex: 50,
          }}
        >
          <div className="glass-card" style={{ width: '100%', maxWidth: 420, background: 'var(--glass-bg-strong)' }}>
            <div className="card-head">
              <div>
                <h2 id="settings-modal-title" className="card-title">Console Settings</h2>
                <p className="card-subtitle">Scanner &amp; appearance preferences</p>
              </div>
              <button
                type="button"
                className="card-more-btn"
                aria-label="Close settings"
                onClick={() => setSettingsOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, cursor: 'pointer' }}>
                <span style={{ fontSize: 13.5, fontWeight: 500 }}>Enable WHOIS check by default</span>
                <input
                  type="checkbox"
                  checked={defaultWhois}
                  onChange={(e) => setDefaultWhois(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
                />
              </label>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }}>
                <span style={{ fontSize: 13.5, fontWeight: 500 }}>Color Theme ({theme === 'light' ? 'Light' : 'Dark'})</span>
                <button type="button" className="chip-btn" onClick={toggleTheme}>
                  Switch to {theme === 'light' ? 'Dark' : 'Light'}
                </button>
              </div>

              <button type="button" className="btn btn-primary" onClick={() => setSettingsOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
