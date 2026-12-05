import React, { useState } from 'react'
import { Search, Sparkles, Shield, Globe, Loader2, AlertCircle, MoreHorizontal } from 'lucide-react'
import { api } from '../api/client'
import VerdictBadge from '../components/VerdictBadge'
import RiskGauge from '../components/RiskGauge'
import WhyFlaggedList from '../components/WhyFlaggedList'
import FeatureChart from '../components/FeatureChart'
import TopSignalsCard from '../components/TopSignalsCard'
import HeroCard from '../components/HeroCard'

const SAMPLE_SAFE_URL = 'https://docs.python.org/3/library/urllib.parse.html'
const SAMPLE_PHISH_URL = 'http://paypal.login-verify.account-update.xyz/webscr/confirm?session=882910'

export default function UrlScannerPage({ defaultWhois = false, onScanComplete }) {
  const [url, setUrl] = useState('')
  const [checkWhois, setCheckWhois] = useState(defaultWhois)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  async function runScan(targetUrl) {
    const trimmed = targetUrl.trim()
    if (!trimmed) {
      setError('Please enter a URL to scan.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const data = await api.scanUrl(trimmed, checkWhois)
      setResult(data)
      if (onScanComplete) onScanComplete()
    } catch (err) {
      setError(err.message || 'Failed to scan URL.')
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    runScan(url)
  }

  function handleSample(sampleUrl) {
    setUrl(sampleUrl)
    runScan(sampleUrl)
  }

  const topSignalItems = result?.feature_contributions?.slice(0, 6).map((c) => ({
    label: c.label,
    pct: Math.max(6, Math.min(100, Math.round(Math.abs(c.contribution) * 2.5 + c.importance))),
  }))

  return (
    <section aria-labelledby="url-scanner-heading">
      <div className="bento-grid">
        {/* Tall Left Panel — URL Input & Feature Snapshot */}
        <div className="glass-card bento-left-tall stagger-1">
          <div className="card-head">
            <div>
              <h1 id="url-scanner-heading" className="card-title" style={{ fontSize: 18 }}>
                Static URL Scanner
              </h1>
              <p className="card-subtitle">Zero-fetch lexical &amp; ML inspection</p>
            </div>
            <button type="button" className="card-more-btn" aria-label="Scanner options">
              <MoreHorizontal size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label htmlFor="url-input" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-body)' }}>
              Target URL
            </label>
            <input
              id="url-input"
              type="text"
              className="pill-input mono"
              placeholder="https://example.com/login"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
                color: 'var(--text-body)',
                cursor: 'pointer',
                minHeight: 44,
              }}
            >
              <input
                type="checkbox"
                checked={checkWhois}
                onChange={(e) => setCheckWhois(e.target.checked)}
                style={{ width: 17, height: 17, accentColor: 'var(--accent)' }}
              />
              <span>Optional WHOIS domain-age check (2s timeout)</span>
            </label>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <Loader2 size={18} /> : <Search size={18} />}
              <span>{loading ? 'Scanning...' : 'Scan URL'}</span>
            </button>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              <button
                type="button"
                className="chip-btn"
                onClick={() => handleSample(SAMPLE_SAFE_URL)}
                disabled={loading}
              >
                <Sparkles size={14} />
                <span>Try Safe URL</span>
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => handleSample(SAMPLE_PHISH_URL)}
                disabled={loading}
              >
                <Sparkles size={14} />
                <span>Try Phishing URL</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="alert alert-error" role="alert" style={{ marginTop: 14 }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <div style={{ marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--divider)', flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
              {result ? 'Static Feature Snapshot' : 'What PhishGuard Inspects'}
            </div>
            {result ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5 }}>
                {[
                  ['URL Length', result.features.url_length],
                  ['Subdomains', result.features.num_subdomains],
                  ['HTTPS', result.features.is_https ? 'Yes' : 'No'],
                  ['Keywords', result.features.suspicious_keyword_count],
                  ['Hyphens', result.features.num_hyphens],
                  ['Digit Ratio', `${Math.round(result.features.digit_ratio * 100)}%`],
                  ['Path Depth', result.features.path_depth],
                  ['Entropy', result.features.url_entropy],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 12,
                      background: 'var(--input-bg)',
                      border: '1px solid var(--glass-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 6,
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                    <strong className="mono" style={{ color: 'var(--text-primary)' }}>{val}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-body)', lineHeight: 1.6 }}>
                Extracts 17 lexical &amp; structural features—including punycode/lookalike domains, IP literals, subdomain nesting, and entropy—without ever sending an HTTP request to the target.
              </p>
            )}
          </div>
        </div>

        {/* Middle Column — Verdict Gauge & Signals / Feature Chart */}
        <div className="bento-col-stack">
          <div className="glass-card stagger-2">
            <div className="card-head">
              <div>
                <h2 className="card-title">Verdict &amp; Risk Meter</h2>
                <p className="card-subtitle">Real-time static classification</p>
              </div>
              {result && <VerdictBadge verdict={result.verdict} />}
            </div>

            {!result ? (
              <div style={{ textAlign: 'center', padding: '26px 12px', color: 'var(--text-muted)' }}>
                <Shield size={34} style={{ color: 'var(--accent)', marginBottom: 8 }} />
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                  Ready to scan
                </div>
                <div style={{ fontSize: 13 }}>
                  Enter a URL or click an example chip on the left.
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: 16, flexWrap: 'wrap', padding: '6px 0 14px' }}>
                  <RiskGauge score={result.risk_score} verdict={result.verdict} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 150 }}>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Model Confidence</div>
                      <div style={{ fontSize: 20, fontWeight: 800 }}>{result.confidence}%</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Active Model</div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{result.model_name}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Host</div>
                      <div className="mono" style={{ fontSize: 12.5, wordBreak: 'break-all' }}>{result.hostname}</div>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid var(--divider)',
                    paddingTop: 12,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    fontSize: 12.5,
                    color: 'var(--text-body)',
                  }}
                >
                  <Globe size={15} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
                  <span>
                    <strong>WHOIS:</strong> {result.whois.note}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="glass-card stagger-3">
            <div className="card-head">
              <div>
                <h2 className="card-title">Why Was This Flagged?</h2>
                <p className="card-subtitle">Triggered signals &amp; feature influence</p>
              </div>
              <button type="button" className="card-more-btn" aria-label="Explanation options">
                <MoreHorizontal size={18} />
              </button>
            </div>

            {result ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <WhyFlaggedList signals={result.signals} />
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Feature Influence (Magenta = Risk, Indigo = Safe)
                  </div>
                  <FeatureChart contributions={result.feature_contributions} />
                </div>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                Per-feature explanations and the influence chart will appear here after scanning a URL.
              </p>
            )}
          </div>
        </div>

        {/* Right Column — Top Risk Signals & Hero Card */}
        <div className="bento-col-stack">
          <TopSignalsCard
            title="Top Risk Signals"
            subtitle={result ? 'Drivers for this URL' : 'Global model weights'}
            items={topSignalItems}
            className="stagger-3"
          />

          <HeroCard
            title="Risk Telemetry"
            subtitle={result ? result.hostname : 'Awaiting target URL'}
            label={result ? `Verdict: ${result.verdict}` : 'Risk Score'}
            value={result ? `${result.risk_score}/100` : '—'}
            delta={result ? `${result.confidence}% confidence` : 'Static engine ready'}
            className="stagger-4"
          />
        </div>
      </div>
    </section>
  )
}
