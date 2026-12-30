# FileSure — Company Filing Story

A single-page React + Vite web app that turns corporate filings JSON (`filings.json`) into a plain-English story readable in one minute on mobile (360px+) and laptop.

## Stack

- **React 18 + Vite** (JavaScript)
- **Plain CSS** (360px-first responsive layout)
- **Recharts** (revenue & profit chart with explicit gaps for missing years)
- **Vitest** (unit tests for financial figures, data rules, and bad input)

## Architecture & Decisions

1. **Single Pure Data Function (`src/lib/analyzeFilings.js`)**
   - `analyzeFilings(rawInput, options)` takes raw JSON (object or string) and returns `{ error, company, years, events, issues }`.
   - The UI reads only this normalized output and never mutates or hardcodes IDs from `filings.json`.

2. **General Data Rules (No Hardcoded IDs)**
   - **Deduplication**: Filings are deduplicated by `id` after normalizing `YYYY-MM-DD` and `DD/MM/YYYY` dates.
   - **Unit Conversion**: `rupees`, `lakhs`, and `crores` are converted to `₹ Crores`.
   - **Unit Outlier Assumption**: If an `Accounts` filing has accounts both before and after (nearest available years, even across a gap), is >20× off both, and reading it in another unit brings it in line, it is converted using that unit and explicitly labeled as an assumption/guess. On the first or last year (single neighbor), a warning is logged without converting.
   - **Revised Accounts**: When multiple `Accounts` filings exist for the same FY, the revised/latest filing is used for headline and chart figures while the original remains visible in the timeline.
   - **Loan Date Anomalies**: `Loan repaid` filings dated before their matching `Loan registered` are flagged in issues without altering the original date.
   - **Missing Years & Cut-off**: Missing intermediate FYs are inserted as `null` points so Recharts renders a gap (`connectNulls={false}`). Using Indian FYs (April–March) and a 30 November post-year-end cut-off, the app notes when recent completed FY accounts are absent (e.g., `"No accounts for FY25-26 in this data."`).
   - **Part-Year Incorporation**: When incorporation falls after April 1 of the first FY, that FY is marked as a part year and growth is not headlined from it.
   - **Neutral Language**: Filings are never called late, and no causal claims are made between events.

3. **360px-First & Long-File Resilience**
   - The timeline shows the latest 5 years by default (each collapsible) with a `"Show all years"` toggle, while summary KPIs, chart, and issues still reflect all filings.
   - Empty files, invalid JSON, missing fields, unknown units/forms, and unexpected render errors display clear recovery messages instead of a blank screen.

## How to Run This Project (After Cloning or Extracting ZIP)

### Prerequisites
- **Node.js** (v18 or newer) and **npm** installed on your machine.

### Steps
1. Open a terminal in the extracted/cloned project folder (`StoryTelling`):
   ```bash
   cd StoryTelling
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the unit tests to verify everything passes:
   ```bash
   npm test
   ```
4. Start the local development server:
   ```bash
   npm run dev
   ```
   Open the local URL printed in the terminal (typically `http://localhost:5173`) in your browser.
5. *(Optional)* Build for production:
   ```bash
   npm run build
   ```

## Production Build & Vercel Deploy

```bash
npm run build
```

Deploy directly to **Vercel** as a Vite static site (`Build Command: npm run build`, `Output Directory: dist`). No backend or environment variables are required.
