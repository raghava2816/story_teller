import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';

function ChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;

  return (
    <div className="chart-tooltip">
      <div className="tooltip-title">{row.displayLabel}</div>
      {!row.hasAccounts ? (
        <div className="tooltip-missing">No accounts in this data</div>
      ) : (
        <>
          <div className="tooltip-row">
            <span className="dot dot-rev" />
            <span>Revenue:</span>
            <strong>₹{row.revenueCr} Cr</strong>
          </div>
          <div className="tooltip-row">
            <span className="dot dot-prof" />
            <span>Profit:</span>
            <strong>₹{row.profitCr} Cr</strong>
          </div>
          <div className="tooltip-orig">
            Reported: {row.originalRevenue} {row.originalUnit} (rev), {row.originalProfit}{' '}
            {row.originalUnit} (profit)
          </div>
          {row.isUnitAssumed && (
            <div className="tooltip-badge tooltip-badge-warn">
              Assumption: treated as crores
            </div>
          )}
          {row.isRevised && (
            <div className="tooltip-badge tooltip-badge-info">
              Uses revised accounts ({row.accountsId})
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function FinancialsChart({ years }) {
  const hasAnyAccounts = years.some((y) => y.hasAccounts);
  const hasGap = years.some((y, idx) => idx > 0 && idx < years.length - 1 && !y.hasAccounts);

  return (
    <section className="card" aria-labelledby="chart-heading">
      <div className="section-header">
        <div>
          <h2 id="chart-heading" className="section-title">
            Revenue &amp; Profit (₹ Crores)
          </h2>
          <p className="section-subtitle">
            All figures converted to crores.{hasGap ? ' Gaps indicate years without accounts.' : ''}
          </p>
        </div>
      </div>

      {!hasAnyAccounts ? (
        <p className="empty-state">No accounts data available to chart.</p>
      ) : (
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart
              data={years}
              margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 11, fill: '#475569' }}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={18}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#475569' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${v}`}
              />
              <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="2 2" />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
              <Line
                type="monotone"
                dataKey="revenueCr"
                name="Revenue (Cr)"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#0f766e' }}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="profitCr"
                name="Profit (Cr)"
                stroke="#1d4ed8"
                strokeWidth={2.2}
                dot={{ r: 3.5, fill: '#1d4ed8' }}
                activeDot={{ r: 5 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
