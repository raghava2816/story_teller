import React from 'react';

function formatCr(val) {
  if (val === null || val === undefined) return '—';
  return `₹${Number(val.toFixed(3))} Cr`;
}

function formatGrowth(pct) {
  if (pct === null || pct === undefined) return '—';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}

export default function SummaryHeader({ company }) {
  const hasGrowth = company.headlineGrowthPct !== null && company.headlineGrowthPct !== undefined;

  return (
    <section className="card summary-card" aria-labelledby="company-name">
      <div className="eyebrow-row">
        <span className="eyebrow">Company Snapshot</span>
        {company.latestFy && (
          <span className="badge badge-neutral">Latest: {company.latestFy}</span>
        )}
      </div>

      <h1 id="company-name" className="company-name">
        {company.name}
      </h1>

      <p className="company-summary">{company.summary}</p>

      {company.missingRecentFyNote && (
        <p className="info-note" role="note">
          {company.missingRecentFyNote}
        </p>
      )}

      <div className="kpi-grid">
        <div className="kpi-box">
          <span className="kpi-label">
            Revenue {company.latestFy ? `(${company.latestFy})` : ''}
          </span>
          <strong className="kpi-value">{formatCr(company.latestRevenueCr)}</strong>
          {company.latestIsUnitAssumed && (
            <span className="kpi-sub badge-warn-text">Unit assumed</span>
          )}
        </div>

        <div className="kpi-box">
          <span className="kpi-label">
            Profit {company.latestFy ? `(${company.latestFy})` : ''}
          </span>
          <strong
            className={`kpi-value ${
              company.latestProfitCr < 0 ? 'value-negative' : ''
            }`}
          >
            {formatCr(company.latestProfitCr)}
          </strong>
        </div>

        <div className="kpi-box">
          <span className="kpi-label">YoY Revenue Growth</span>
          <strong
            className={`kpi-value ${
              hasGrowth && company.headlineGrowthPct >= 0 ? 'value-positive' : ''
            }`}
          >
            {formatGrowth(company.headlineGrowthPct)}
          </strong>
          {company.headlineGrowthNote && (
            <span className="kpi-sub">{company.headlineGrowthNote}</span>
          )}
        </div>
      </div>
    </section>
  );
}
