import React from 'react'
import {
  ShieldCheck,
  Link2,
  Mail,
  LayoutDashboard,
  FlaskConical,
  Clock,
  Info,
  Settings,
  Sun,
  Moon,
} from 'lucide-react'

const MENU_ITEMS = [
  { id: 'scan', label: 'Scan URL', shortLabel: 'Scan', icon: Link2 },
  { id: 'email', label: 'Email Analyzer', shortLabel: 'Email', icon: Mail },
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dash', icon: LayoutDashboard },
  { id: 'model-lab', label: 'Model Lab', shortLabel: 'Models', icon: FlaskConical },
  { id: 'history', label: 'History', shortLabel: 'History', icon: Clock },
  { id: 'about', label: 'About', shortLabel: 'About', icon: Info },
]

export function MobileNav({ activePage, onNavigate }) {
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {MENU_ITEMS.map(({ id, shortLabel, label, icon: Icon }) => {
        const active = activePage === id
        return (
          <button
            key={id}
            type="button"
            className={`mobile-nav-btn ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
            aria-label={label}
            onClick={() => onNavigate(id)}
          >
            <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{shortLabel}</span>
          </button>
        )
      })}
    </nav>
  )
}

export default function Sidebar({ activePage, onNavigate, theme, onToggleTheme, onOpenSettings }) {
  const isDark = theme === 'dark'

  return (
      <aside className="sidebar" aria-label="Main sidebar">
        <div>
          <div className="sidebar-brand">
            <div className="sidebar-logo-box" aria-hidden="true">
              <ShieldCheck size={20} strokeWidth={1.75} />
            </div>
            <div className="sidebar-brand-text">
              <span className="sidebar-brand-title">PhishGuard</span>
              <span className="sidebar-brand-sub">Security Console</span>
            </div>
          </div>

          <div className="sidebar-section-label">Menu</div>
          <nav className="sidebar-nav" aria-label="Primary navigation">
            {MENU_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activePage === id
              return (
                <button
                  key={id}
                  type="button"
                  className={`sidebar-item ${active ? 'active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  aria-label={label}
                  title={label}
                  onClick={() => onNavigate(id)}
                >
                  <span className="sidebar-item-left">
                    <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                    <span className="sidebar-item-label">{label}</span>
                  </span>
                  {active && <span className="sidebar-dot" aria-hidden="true" />}
                </button>
              )
            })}
          </nav>
        </div>

        <div>
          <div className="sidebar-section-label">Configuration</div>
          <div className="sidebar-nav">
            <button
              type="button"
              className="sidebar-item"
              aria-label="Settings"
              title="Settings"
              onClick={onOpenSettings}
            >
              <span className="sidebar-item-left">
                <Settings size={20} strokeWidth={1.75} aria-hidden="true" />
                <span className="sidebar-item-label">Settings</span>
              </span>
            </button>

            <div className="theme-switch-row">
              <span className="theme-switch-label">
                {isDark ? <Moon size={18} strokeWidth={1.75} /> : <Sun size={18} strokeWidth={1.75} />}
                <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="switch-pill"
                data-checked={isDark}
                onClick={onToggleTheme}
              >
                <span className="switch-thumb" />
              </button>
            </div>
          </div>
        </div>
      </aside>
  )
}
