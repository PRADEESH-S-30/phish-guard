import React, { useEffect, useState } from 'react'
import { Award, AlertCircle, Info, MoreHorizontal } from 'lucide-react'
import { api } from '../api/client'

function MetricBar({ label, value, color = 'var(--accent)' }) {
  const pct = Math.round(value * 1000) / 10
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
        <span style={{ color: 'var(--text-body)', fontWeight: 500 }}>{label}</span>
        <strong className="mono" style={{ color: 'var(--text-primary)' }}>{pct.toFixed(1)}%</strong>
      </div>
      <div className="signal-bar-track">
        <div className="signal-bar-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  )
}

export default function ModelLabPage() {
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .getModelMetrics()
      .then(setMetrics)
      .catch((err) => setError(err.message || 'Failed to load model metrics.'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <section aria-labelledby="model-lab-heading" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="glass-card">
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>Loading model evaluation metrics...</p>
        </div>
      )}

      {metrics && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 24 }}>
            {metrics.models.map((m, idx) => {
              const isBest = m.key === metrics.best_model_key
              return (
                <div
                  key={m.key}
                  className={`glass-card stagger-${idx + 1}`}
                  style={{
                    borderColor: isBest ? 'var(--accent)' : 'var(--glass-border)',
                  }}
                >
                  <div className="card-head">
                    <div>
                      <h2 className="card-title">{m.name}</h2>
                      <p className="card-subtitle">ROC-AUC: {(m.roc_auc * 100).toFixed(1)}%</p>
                    </div>
                    {isBest ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Award size={13} />
                        ACTIVE
                      </span>
                    ) : (
                      <MoreHorizontal size={18} style={{ color: 'var(--text-muted)' }} />
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <MetricBar label="Accuracy" value={m.accuracy} color="var(--lavender)" />
                    <MetricBar label="Precision" value={m.precision} color="var(--magenta)" />
                    <MetricBar label="Recall" value={m.recall} color="var(--accent)" />
                    <MetricBar label="F1 Score" value={m.f1} color="var(--accent-end)" />
                  </div>
                </div>
              )
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
            <div className="glass-card stagger-3">
              <div className="card-head">
                <div>
                  <h2 id="model-lab-heading" className="card-title">Test Set Confusion Matrices</h2>
                  <p className="card-subtitle">
                    {metrics.dataset.total_samples} samples ({metrics.dataset.train_samples} train / {metrics.dataset.test_samples} test)
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {metrics.models.map((m) => (
                  <div
                    key={m.key}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: 'var(--input-bg)',
                      border: '1px solid var(--glass-border)',
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{m.name}</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, textAlign: 'center', fontSize: 12 }}>
                      <div style={{ padding: 6, borderRadius: 10, background: 'var(--safe-soft)' }}>
                        <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>TN</div>
                        <strong className="mono">{m.confusion_matrix.tn}</strong>
                      </div>
                      <div style={{ padding: 6, borderRadius: 10, background: 'var(--suspicious-soft)' }}>
                        <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>FP</div>
                        <strong className="mono">{m.confusion_matrix.fp}</strong>
                      </div>
                      <div style={{ padding: 6, borderRadius: 10, background: 'var(--phishing-soft)' }}>
                        <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>FN</div>
                        <strong className="mono">{m.confusion_matrix.fn}</strong>
                      </div>
                      <div style={{ padding: 6, borderRadius: 10, background: 'var(--safe-soft)' }}>
                        <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>TP</div>
                        <strong className="mono">{m.confusion_matrix.tp}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-card stagger-4">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Why Precision &amp; Recall Matter More Than Accuracy</h2>
                  <p className="card-subtitle">SOC triage trade-off analysis</p>
                </div>
                <Info size={18} style={{ color: 'var(--accent)' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, color: 'var(--text-body)', fontSize: 13.5, lineHeight: 1.6 }}>
                <p style={{ margin: 0 }}>
                  In real-world security operations, legitimate URLs outnumber phishing URLs by orders of magnitude. A naive classifier could achieve high accuracy simply by predicting "Safe" most of the time.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>False Negatives (Low Recall)</strong> mean a real phishing link slips past triage and can cause credential theft or ransomware. <strong>False Positives (Low Precision)</strong> cause analyst alert fatigue and block legitimate business workflows.
                </p>
                <p style={{ margin: 0 }}>
                  PhishGuard selects the deployed model (currently <strong>{metrics.best_model_name}</strong>) by <strong>F1-score</strong>, breaking ties on Recall.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
