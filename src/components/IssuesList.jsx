import React from 'react';

export default function IssuesList({ issues }) {
  return (
    <section className="card" aria-labelledby="issues-heading">
      <div className="section-header">
        <div>
          <h2 id="issues-heading" className="section-title">
            Problems we found in the data
          </h2>
          <p className="section-subtitle">
            {issues.length === 0
              ? 'No data anomalies were detected in this file.'
              : `${issues.length} data ${issues.length === 1 ? 'issue' : 'issues'} flagged and handled automatically.`}
          </p>
        </div>
      </div>

      {issues.length > 0 && (
        <ul className="issues-list">
          {issues.map((issue, idx) => (
            <li key={`${issue.filingId}-${issue.type}-${idx}`} className="issue-card">
              <div className="issue-top">
                <strong className="issue-title">{issue.title}</strong>
                <span className="badge badge-warn">Filing {issue.filingId}</span>
              </div>
              <p className="issue-detail">
                <span className="issue-label">What:</span> {issue.what}
              </p>
              <p className="issue-detail">
                <span className="issue-label">How we handled it:</span> {issue.howHandled}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
