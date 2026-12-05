import React from 'react'
import { ShieldCheck, AlertTriangle, ShieldAlert } from 'lucide-react'

export default function VerdictBadge({ verdict }) {
  const Icon =
    verdict === 'Safe'
      ? ShieldCheck
      : verdict === 'Suspicious'
        ? AlertTriangle
        : ShieldAlert

  return (
    <span className={`verdict-badge ${verdict}`}>
      <Icon size={18} aria-hidden="true" />
      <span>{verdict}</span>
    </span>
  )
}
