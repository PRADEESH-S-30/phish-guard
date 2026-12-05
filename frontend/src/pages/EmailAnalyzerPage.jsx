import React, { useState } from 'react'
import { Mail, Sparkles, Loader2, AlertCircle, ExternalLink, AlertTriangle, MoreHorizontal } from 'lucide-react'
import { api } from '../api/client'
import VerdictBadge from '../components/VerdictBadge'
import RiskGauge from '../components/RiskGauge'
import WhyFlaggedList from '../components/WhyFlaggedList'
import TopSignalsCard from '../components/TopSignalsCard'
import HeroCard from '../components/HeroCard'

const SAMPLE_PHISHING_EMAIL = `From: security-alert@paypa1-support.xyz
Reply-To: urgent-billing@gmail.com
Subject: Urgent: Your account has been suspended!

Dear Valued Customer,

We detected unauthorized login activity on your account. Your account will be permanently terminated within 24 hours unless you verify your identity and update your payment details immediately.

Click here to restore access: <a href="http://198.51.100.42/paypal/login.php">https://www.paypal.com/security/verify</a>

Also review the attached invoice_statement.zip for recent charges.

Thank you,
Account Security Team`

const SAMPLE_SAFE_EMAIL = `From: notifications@github.com
Reply-To: noreply@github.com
Subject: [phishguard] Pull request #12 merged

Hi Alex,

Your pull request "Add unit tests for URL feature extractor" has been merged into main.

View the commit diff at: https://github.com/org/phishguard/pull/12

Best,
GitHub Notifications`

function HighlightedEmailPreview({ text, phrases }) {
  if (!phrases || phrases.length === 0) {
    return (
      <pre
        className="mono"
        style={{
          margin: 0,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          fontSize: 12,
          color: 'var(--text-body)',
          background: 'var(--input-bg)',
          padding: 12,
          borderRadius: 14,
          border: '1px solid var(--glass-border)',
        }}
      >
        {text}
      </pre>
    )
  }

  const escaped = phrases
    .map((p) => p.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter(Boolean)
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi')
  const parts = text.split(regex)

  return (
    <pre
      className="mono"
      style={{
        margin: 0,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        fontSize: 12,
        color: 'var(--text-primary)',
        background: 'var(--input-bg)',
        padding: 12,
        borderRadius: 14,
        border: '1px solid var(--glass-border)',
        lineHeight: 1.6,
      }}
    >
      {parts.map((part, idx) => {
        const match = phrases.find((p) => p.phrase.toLowerCase() === part.toLowerCase())
        if (!match) return <span key={idx}>{part}</span>
        const isHigh = match.severity === 'high'
        return (
          <mark
            key={idx}
            title={`${match.category}: ${match.explanation}`}
            style={{
              backgroundColor: isHigh ? 'var(--phishing-soft)' : 'var(--suspicious-soft)',
              color: 'var(--text-primary)',
              borderBottom: `2px solid ${isHigh ? 'var(--phishing-dot)' : 'var(--suspicious-dot)'}`,
              borderRadius: 4,
              padding: '1px 4px',
            }}
          >
            {part}
          </mark>
        )
      })}
    </pre>
  )
}

export default function EmailAnalyzerPage({ onScanComplete }) {
  const [emailText, setEmailText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  async function runAnalysis(targetText) {
    const trimmed = targetText.trim()
    if (!trimmed) {
      setError('Please paste raw email text or headers to analyze.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const data = await api.scanEmail(trimmed)
      setResult(data)
      if (onScanComplete) onScanComplete()
    } catch (err) {
      setError(err.message || 'Failed to analyze email.')
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    runAnalysis(emailText)
  }

  function loadSample(sample) {
    setEmailText(sample)
    runAnalysis(sample)
  }

  const emailTopItems = result?.signals?.map((s) => ({
    label: s.label,
    pct: s.severity === 'high' ? 88 : s.severity === 'medium' ? 56 : 28,
  }))

  return (
    <section aria-labelledby="email-analyzer-heading">
      <div className="bento-grid">
        {/* Tall Left Panel — Email Input & Highlighted Preview */}
        <div className="glass-card bento-left-tall stagger-1">
          <div className="card-head">
            <div>
              <h1 id="email-analyzer-heading" className="card-title" style={{ fontSize: 18 }}>
                Email Analyzer
              </h1>
              <p className="card-subtitle">Headers, lures &amp; embedded URLs</p>
            </div>
            <button type="button" className="card-more-btn" aria-label="Email analyzer options">
              <MoreHorizontal size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label htmlFor="email-textarea" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-body)' }}>
              Raw Email Text or Headers
            </label>
            <textarea
              id="email-textarea"
              className="glass-textarea"
              placeholder="Paste email headers (From, Reply-To, Subject) and body..."
              value={emailText}
              onChange={(e) => setEmailText(e.target.value)}
            />

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="chip-btn"
                onClick={() => loadSample(SAMPLE_PHISHING_EMAIL)}
                disabled={loading}
              >
                <Sparkles size={14} />
                <span>Try Phishing Email</span>
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => loadSample(SAMPLE_SAFE_EMAIL)}
                disabled={loading}
              >
                <Sparkles size={14} />
                <span>Try Safe Email</span>
              </button>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <Loader2 size={18} /> : <Mail size={18} />}
              <span>{loading ? 'Analyzing...' : 'Analyze Email'}</span>
            </button>
          </form>

          {error && (
            <div className="alert alert-error" role="alert" style={{ marginTop: 14 }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--divider)' }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                Highlighted Suspicious Phrases
              </div>
              <HighlightedEmailPreview text={emailText} phrases={result.highlighted_phrases} />
            </div>
          )}
        </div>

        {/* Middle Column — Verdict & Signals + Links */}
        <div className="bento-col-stack">
          <div className="glass-card stagger-2">
            <div className="card-head">
              <div>
                <h2 className="card-title">Email Verdict</h2>
                <p className="card-subtitle">Social-engineering &amp; link score</p>
              </div>
              {result && <VerdictBadge verdict={result.verdict} />}
            </div>

            {!result ? (
              <div style={{ textAlign: 'center', padding: '26px 12px', color: 'var(--text-muted)' }}>
                <Mail size={34} style={{ color: 'var(--accent)', marginBottom: 8 }} />
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  No email analyzed yet
                </div>
                <div style={{ fontSize: 13 }}>
                  Paste raw email text or click a sample button on the left.
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                <RiskGauge score={result.risk_score} verdict={result.verdict} />
                <div style={{ flex: 1, minWidth: 160 }}>
                  <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text-body)' }}>{result.summary}</p>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    Confidence: <strong style={{ color: 'var(--text-primary)' }}>{result.confidence}%</strong>
                  </div>
                  {(result.sender_domain || result.reply_to_domain) && (
                    <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                      <div>From: <span className="mono">{result.sender_domain || 'N/A'}</span></div>
                      <div>Reply-To: <span className="mono">{result.reply_to_domain || 'N/A'}</span></div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="glass-card stagger-3">
            <div className="card-head">
              <div>
                <h2 className="card-title">Triggered Signals &amp; Links</h2>
                <p className="card-subtitle">
                  {result ? `${result.extracted_links.length} link(s) inspected` : 'Waiting for email input'}
                </p>
              </div>
              <button type="button" className="card-more-btn" aria-label="Email signals options">
                <MoreHorizontal size={18} />
              </button>
            </div>

            {result ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <WhyFlaggedList
                  signals={result.signals}
                  emptyMessage="No social-engineering or header spoofing signals detected."
                />
                {result.extracted_links.map((link, idx) => (
                  <div
                    key={`${link.url}-${idx}`}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: 'var(--input-bg)',
                      border: '1px solid var(--glass-border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <VerdictBadge verdict={link.verdict} />
                      <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Risk {link.risk_score}/100
                      </span>
                    </div>
                    <div className="mono" style={{ fontSize: 12, wordBreak: 'break-all', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ExternalLink size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <span>{link.url}</span>
                    </div>
                    {link.mismatch && (
                      <div style={{ marginTop: 6, fontSize: 12, color: 'var(--phishing)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <AlertTriangle size={13} />
                        <span>Display text "{link.display_text}" does not match destination!</span>
                      </div>
                    )}
                    <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--text-body)' }}>{link.top_reason}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                Detected lure phrases and individual link verdicts will appear here.
              </p>
            )}
          </div>
        </div>

        {/* Right Column — Top Risk Signals & Hero Card */}
        <div className="bento-col-stack">
          <TopSignalsCard
            title="Email Signal Breakdown"
            subtitle={result ? 'Severity weights' : 'Heuristic categories'}
            items={emailTopItems}
            className="stagger-3"
          />

          <HeroCard
            title="Email Risk Score"
            subtitle={result ? `${result.extracted_links.length} extracted link(s)` : 'Awaiting email input'}
            label={result ? `Verdict: ${result.verdict}` : 'Risk Score'}
            value={result ? `${result.risk_score}/100` : '—'}
            delta={result ? `${result.highlighted_phrases.length} flagged phrases` : 'Heuristic + URL engine'}
            className="stagger-4"
          />
        </div>
      </div>
    </section>
  )
}
