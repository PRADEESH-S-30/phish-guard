import React from 'react'
import {
  ShieldCheck,
  Link2,
  Mail,
  LayoutDashboard,
  FlaskConical,
  Info,
  Sun,
  Moon,
} from 'lucide-react'

const NAV_ITEMS = [
  { id: 'scan', label: 'Scan', icon: Link2 },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'model-lab', label: 'Model Lab', icon: FlaskConical },
  { id: 'about', label: 'About', icon: Info },
]

export default function Navbar({ activePage, onNavigate, theme, onToggleTheme }) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="brand" role="banner">
          <div className="brand-icon" aria-hidden="true">
            <ShieldCheck size={20} />
          </div>
          <span>PhishGuard</span>
        </div>

        <nav className="nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activePage === id
            return (
              <button
                key={id}
                type="button"
                className={`nav-btn ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate(id)}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{label}</span>
              </button>
            )
          })}
        </nav>

        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  )
}
