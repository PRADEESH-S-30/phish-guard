import React, { useEffect, useState } from 'react'
import { Trash2, RefreshCw, AlertCircle, Inbox, ChevronLeft, ChevronRight } from 'lucide-react'
import { api } from '../api/client'
import VerdictBadge from '../components/VerdictBadge'

const PAGE_SIZE = 8

export default function HistoryPage({ initialSearch = '', onHistoryChanged }) {
  const [data, setData] = useState(null)
  const [search, setSearch] = useState(initialSearch)
  const [verdictFilter, setVerdictFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    setSearch(initialSearch)
    setPage(1)
  }, [initialSearch])

  async function loadHistory(opts = {}) {
    setLoading(true)
    setError('')
    try {
      const res = await api.getHistory({
        search: opts.search ?? search,
        verdict: opts.verdict ?? verdictFilter,
        inputType: opts.inputType ?? typeFilter,
      })
      setData(res)
    } catch (err) {
      setError(err.message || 'Failed to load scan history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadHistory()
  }, [verdictFilter, typeFilter, initialSearch])

  async function handleClear() {
    try {
      await api.clearHistory()
      setConfirmClear(false)
      setSearch('')
      setVerdictFilter('')
      setTypeFilter('')
      setPage(1)
      await loadHistory({ search: '', verdict: '', inputType: '' })
      if (onHistoryChanged) onHistoryChanged()
    } catch (err) {
      setError(err.message || 'Failed to clear history.')
    }
  }

  const items = data?.items || []
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedItems = items.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  return (
    <section aria-labelledby="history-heading">
      <div className="glass-card stagger-1">
        <div className="card-head" style={{ flexWrap: 'wrap' }}>
          <div>
            <h1 id="history-heading" className="card-title" style={{ fontSize: 18 }}>
              Scan History
            </h1>
            <p className="card-subtitle">
              {data ? `${data.total_scans} total scan(s) stored in SQLite` : 'Loading audit log...'}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" onClick={() => loadHistory()}>
              <RefreshCw size={16} />
              <span>Refresh</span>
            </button>

            {!confirmClear ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setConfirmClear(true)}
                disabled={!data || data.total_scans === 0}
              >
                <Trash2 size={16} />
                <span>Clear history</span>
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-danger" onClick={handleClear}>
                  Confirm Clear All
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setConfirmClear(false)}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            loadHistory()
          }}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}
        >
          <input
            type="text"
            className="pill-input"
            style={{ flex: '1 1 220px' }}
            placeholder="Filter by URL, email text, or summary..."
            value={search}
            onChange={(e) => {
              const val = e.target.value
              setSearch(val)
              setPage(1)
              if (val === '') loadHistory({ search: '' })
            }}
            aria-label="Filter scan history"
          />
          <button type="submit" className="btn btn-primary">
            Apply Search
          </button>
        </form>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
          {['', 'Safe', 'Suspicious', 'Phishing'].map((v) => (
            <button
              key={v || 'all-verdicts'}
              type="button"
              className={`chip-btn ${verdictFilter === v ? 'active' : ''}`}
              onClick={() => {
                setVerdictFilter(v)
                setPage(1)
              }}
            >
              {v || 'All Verdicts'}
            </button>
          ))}
          <span style={{ width: 1, background: 'var(--divider)', margin: '0 4px' }} />
          {['', 'url', 'email'].map((t) => (
            <button
              key={t || 'all-types'}
              type="button"
              className={`chip-btn ${typeFilter === t ? 'active' : ''}`}
              onClick={() => {
                setTypeFilter(t)
                setPage(1)
              }}
            >
              {t === '' ? 'All Types' : t.toUpperCase()}
            </button>
          ))}
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)', margin: '24px 0' }}>Loading scan history...</p>
        ) : pagedItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-muted)' }}>
            <Inbox size={32} style={{ color: 'var(--accent)', marginBottom: 8 }} />
            <p style={{ margin: 0 }}>No matching scans found.</p>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Type</th>
                    <th>Input</th>
                    <th>Verdict</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedItems.map((item) => (
                    <tr key={item.id}>
                      <td className="mono" style={{ fontSize: 12, whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                        {new Date(item.timestamp).toLocaleString()}
                      </td>
                      <td style={{ fontWeight: 700, fontSize: 12, textTransform: 'uppercase' }}>
                        {item.input_type}
                      </td>
                      <td className="mono" style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.input_text}
                      </td>
                      <td>
                        <VerdictBadge verdict={item.verdict} />
                      </td>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {item.score}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, flexWrap: 'wrap', gap: 10 }}>
                <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Page {safePage} of {totalPages}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={15} />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    className="chip-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <span>Next</span>
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
