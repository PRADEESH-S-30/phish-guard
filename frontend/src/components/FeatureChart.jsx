import React from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ReferenceLine,
  CartesianGrid,
} from 'recharts'

export default function FeatureChart({ contributions }) {
  if (!contributions || contributions.length === 0) {
    return null
  }

  const data = contributions.map((item) => ({
    name: item.label,
    contribution: item.contribution,
    direction: item.direction,
    value: item.value,
  }))

  return (
    <div style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 6, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(154,160,188,0.18)" />
          <XAxis
            type="number"
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={132}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--text-body)', fontSize: 11.5, fontWeight: 500 }}
          />
          <ReferenceLine x={0} stroke="rgba(154,160,188,0.45)" />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--glass-bg-solid)',
              border: '1px solid var(--glass-border)',
              borderRadius: 12,
              color: 'var(--text-primary)',
              fontSize: 12,
              boxShadow: 'var(--glass-shadow)',
            }}
            formatter={(val, _name, props) => [
              `${val > 0 ? '+' : ''}${val} (value: ${props.payload.value})`,
              'Risk Influence',
            ]}
          />
          <Bar dataKey="contribution" radius={[6, 6, 6, 6]} barSize={14}>
            {data.map((entry, idx) => {
              const fill =
                entry.direction === 'risk'
                  ? '#D946EF'
                  : entry.direction === 'safe'
                    ? '#5B63F5'
                    : '#C4B5FD'
              return <Cell key={`cell-${idx}`} fill={fill} />
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
