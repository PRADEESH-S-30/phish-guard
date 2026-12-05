import React from 'react'
import { ShieldCheck, Lock, AlertTriangle, Cpu } from 'lucide-react'

export default function AboutPage() {
  return (
    <section aria-labelledby="about-heading" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
      <div className="glass-card stagger-1">
        <div className="card-head">
          <div>
            <h1 id="about-heading" className="card-title">Zero-Fetch Static Analysis</h1>
            <p className="card-subtitle">Safe by design</p>
          </div>
          <Lock size={20} style={{ color: 'var(--accent)' }} />
        </div>
        <p style={{ margin: 0, color: 'var(--text-body)', fontSize: 13.5, lineHeight: 1.6 }}>
          PhishGuard never visits, resolves HTTP connections, or executes JavaScript on submitted URLs. All 17 lexical and structural features—including subdomain depth, punycode/lookalike detection, keyword density, entropy, and special character ratios—are extracted purely from the URL string.
        </p>
      </div>

      <div className="glass-card stagger-2">
        <div className="card-head">
          <div>
            <h2 className="card-title">Explainable Machine Learning</h2>
            <p className="card-subtitle">Transparent SOC triage</p>
          </div>
          <Cpu size={20} style={{ color: 'var(--accent)' }} />
        </div>
        <p style={{ margin: 0, color: 'var(--text-body)', fontSize: 13.5, lineHeight: 1.6 }}>
          Every prediction pairs a trained scikit-learn/XGBoost classifier with plain-English signal cards ("Why was this flagged?") and per-feature influence bars so analysts can verify every verdict.
        </p>
      </div>

      <div className="glass-card stagger-3">
        <div className="card-head">
          <div>
            <h2 className="card-title">Known Limitations</h2>
            <p className="card-subtitle">What static analysis cannot catch alone</p>
          </div>
          <AlertTriangle size={20} style={{ color: 'var(--suspicious-dot)' }} />
        </div>
        <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-body)', fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <li>Attackers routinely use valid HTTPS certificates; HTTPS alone does not guarantee safety.</li>
          <li>Phishing hosted on compromised legitimate domains will have clean lexical domain features.</li>
          <li>Shortened URLs obscure the final landing page until expanded in a sandboxed browser.</li>
        </ul>
      </div>

      <div className="glass-card stagger-4">
        <div className="card-head">
          <div>
            <h2 className="card-title">Architecture &amp; Stack</h2>
            <p className="card-subtitle">Built for reproducibility</p>
          </div>
          <ShieldCheck size={20} style={{ color: 'var(--safe-dot)' }} />
        </div>
        <p style={{ margin: 0, color: 'var(--text-body)', fontSize: 13.5, lineHeight: 1.6 }}>
          Python 3.12 · FastAPI · scikit-learn · XGBoost · SQLite · React · Vite · Recharts · Plus Jakarta Sans &amp; JetBrains Mono.
        </p>
      </div>
    </section>
  )
}
