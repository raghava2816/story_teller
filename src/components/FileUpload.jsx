import React, { useRef } from 'react';

export default function FileUpload({ onFileText, onReset, isCustomData, fileName }) {
  const inputRef = useRef(null);

  const handleChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onFileText(String(reader.result ?? ''), file.name);
    };
    reader.onerror = () => {
      onFileText('', file.name);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <section className="card upload-card" aria-labelledby="upload-heading">
      <h2 id="upload-heading" className="section-title">
        Try another filings JSON
      </h2>
      <p className="section-subtitle">
        Upload a JSON file in the same format to generate its story locally in your browser.
        Nothing is sent to a server.
      </p>

      <div className="upload-actions">
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          id="json-upload-input"
          onChange={handleChange}
        />
        <label htmlFor="json-upload-input" className="btn-primary">
          Choose JSON file
        </label>

        {isCustomData && (
          <button type="button" className="btn-secondary" onClick={onReset}>
            Reset to sample data
          </button>
        )}
      </div>

      {isCustomData && fileName && (
        <p className="upload-status">Currently viewing: {fileName}</p>
      )}
    </section>
  );
}
