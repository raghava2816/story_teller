import React, { useState } from 'react';

export default function Timeline({ years }) {
  const [showAll, setShowAll] = useState(false);
  const [collapsedMap, setCollapsedMap] = useState({});

  const orderedYears = [...years].reverse();
  const visibleYears = showAll ? orderedYears : orderedYears.slice(0, 5);
  const hiddenCount = Math.max(0, orderedYears.length - 5);

  const toggleYear = (fy) => {
    setCollapsedMap((prev) => ({ ...prev, [fy]: !prev[fy] }));
  };

  return (
    <section className="card" aria-labelledby="timeline-heading">
      <div className="section-header">
        <div>
          <h2 id="timeline-heading" className="section-title">
            Year-by-Year Timeline
          </h2>
          <p className="section-subtitle">
            {showAll || hiddenCount === 0
              ? `Showing all ${orderedYears.length} financial years, newest first.`
              : `Showing latest 5 of ${orderedYears.length} financial years.`}
          </p>
        </div>
      </div>

      <div className="timeline-list">
        {visibleYears.map((yr) => {
          const isCollapsed = Boolean(collapsedMap[yr.fy]);

          return (
            <article key={yr.fy} className="timeline-year">
              <button
                type="button"
                className="year-toggle"
                aria-expanded={!isCollapsed}
                onClick={() => toggleYear(yr.fy)}
              >
                <div className="year-toggle-left">
                  <span className="year-label">{yr.displayLabel}</span>
                  {yr.isPartYear && (
                    <span className="badge badge-neutral">Part year</span>
                  )}
                  {yr.isRevised && (
                    <span className="badge badge-info">Revised</span>
                  )}
                  {yr.isUnitAssumed && (
                    <span className="badge badge-warn">Assumed unit</span>
                  )}
                </div>

                <div className="year-toggle-right">
                  {yr.hasAccounts ? (
                    <span className="year-fig">
                      Rev ₹{yr.revenueCr} Cr · Prof ₹{yr.profitCr} Cr
                    </span>
                  ) : (
                    <span className="year-fig-muted">No accounts in data</span>
                  )}
                  <span className="chevron" aria-hidden="true">
                    {isCollapsed ? '▸' : '▾'}
                  </span>
                </div>
              </button>

              {!isCollapsed && (
                <div className="year-body">
                  {yr.hasAccounts ? (
                    <div className="year-meta-grid">
                      <div>
                        <span className="meta-label">Accounts ({yr.accountsId}):</span>{' '}
                        Revenue ₹{yr.revenueCr} Cr, Profit ₹{yr.profitCr} Cr{' '}
                        <span className="meta-orig">
                          (reported as {yr.originalRevenue} {yr.originalUnit} /{' '}
                          {yr.originalProfit} {yr.originalUnit})
                        </span>
                      </div>
                      {yr.growthPct !== null && (
                        <div>
                          <span className="meta-label">YoY Revenue Change:</span>{' '}
                          {yr.growthPct > 0 ? '+' : ''}
                          {yr.growthPct.toFixed(1)}%
                        </div>
                      )}
                      {yr.growthSkippedPartYear && (
                        <div className="meta-muted">
                          YoY growth not headlined because the prior year was a part year.
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="meta-muted">
                      Accounts: not in this data for {yr.displayLabel}.
                    </p>
                  )}

                  <div className="annual-return-line">
                    <span className="meta-label">Annual return:</span>{' '}
                    {yr.annualReturn.present
                      ? `Filed (${yr.annualReturn.id}, ${yr.annualReturn.shareholders ?? '—'} shareholders)`
                      : yr.annualReturn.label}
                  </div>

                  {yr.partYearReason && (
                    <p className="meta-muted">{yr.partYearReason}.</p>
                  )}

                  {yr.events.length > 0 ? (
                    <ul className="event-list">
                      {yr.events.map((evt) => (
                        <li
                          key={`${evt.id}-${evt.filed}`}
                          className={`event-item ${
                            evt.dateAnomaly ? 'event-anomaly' : ''
                          } ${evt.isSuperseded ? 'event-superseded' : ''}`}
                        >
                          <span className="event-date">{evt.filedFormatted}</span>
                          <span className="event-text">
                            <span className="event-id">{evt.id}</span> · {evt.summary}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="meta-muted">No filings recorded in {yr.displayLabel}.</p>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {hiddenCount > 0 && (
        <div className="show-all-wrap">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll
              ? 'Show latest 5 years only'
              : `Show all years (${orderedYears.length})`}
          </button>
        </div>
      )}
    </section>
  );
}
