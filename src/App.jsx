import React, { useMemo, useState } from 'react';
import sampleFilings from '../filings.json';
import { analyzeFilings } from './lib/analyzeFilings.js';
import SummaryHeader from './components/SummaryHeader.jsx';
import FinancialsChart from './components/FinancialsChart.jsx';
import Timeline from './components/Timeline.jsx';
import IssuesList from './components/IssuesList.jsx';
import FileUpload from './components/FileUpload.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

export default function App() {
  const [rawInput, setRawInput] = useState(sampleFilings);
  const [customFileName, setCustomFileName] = useState('');
  const isCustomData = customFileName !== '';

  const analysis = useMemo(() => analyzeFilings(rawInput), [rawInput]);

  const handleFileText = (text, name) => {
    setRawInput(text);
    setCustomFileName(name || 'uploaded.json');
  };

  const handleReset = () => {
    setRawInput(sampleFilings);
    setCustomFileName('');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">F</span>
            <span className="brand-name">FileSure</span>
            <span className="brand-tag">Filing Story</span>
          </div>
          {isCustomData && (
            <button type="button" className="btn-link" onClick={handleReset}>
              Sample data
            </button>
          )}
        </div>
      </header>

      <main className="main-container">
        <ErrorBoundary onReset={handleReset}>
          {analysis.error ? (
            <section className="card error-card" role="alert">
              <h1 className="error-title">{analysis.error.title}</h1>
              <p className="error-message">{analysis.error.message}</p>
              {isCustomData && (
                <button type="button" className="btn-primary" onClick={handleReset}>
                  Back to sample company
                </button>
              )}
            </section>
          ) : (
            <>
              <SummaryHeader company={analysis.company} />
              <FinancialsChart years={analysis.years} />
              <Timeline years={analysis.years} />
              <IssuesList issues={analysis.issues} />
            </>
          )}
        </ErrorBoundary>

        <FileUpload
          onFileText={handleFileText}
          onReset={handleReset}
          isCustomData={isCustomData}
          fileName={customFileName}
        />
      </main>

      <footer className="footer">
        <p>Figures are parsed from the uploaded JSON in your browser. Units normalized to ₹ Crores.</p>
      </footer>
    </div>
  );
}
