import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { analyzeFilings } from './analyzeFilings.js';

const sampleRaw = JSON.parse(
  readFileSync(resolve(process.cwd(), 'filings.json'), 'utf-8')
);

const DEC_2026 = new Date('2026-12-30T12:00:00Z');

describe('analyzeFilings - sample filings.json checks', () => {
  const result = analyzeFilings(sampleRaw, { now: DEC_2026 });

  it('returns no error and extracts company metadata', () => {
    expect(result.error).toBeNull();
    expect(result.company.name).toBe('Tarangini Packaging Private Limited');
    expect(result.company.latestFy).toBe('FY24-25');
    expect(result.company.latestRevenueCr).toBe(11.246);
    expect(result.company.latestProfitCr).toBe(1.023);
    expect(result.company.missingRecentFyNote).toBe('No accounts for FY25-26 in this data.');
  });

  it('matches all expected revenue figures in crores', () => {
    const byShort = Object.fromEntries(
      result.years.map((y) => [y.shortLabel, y.revenueCr])
    );

    expect(byShort.FY17).toBe(0.184);
    expect(byShort.FY18).toBe(0.964);
    expect(byShort.FY19).toBe(2.147);
    expect(byShort.FY20).toBe(1.983);
    expect(byShort.FY21).toBeNull(); // missing FY20-21 accounts -> gap
    expect(byShort.FY22).toBe(4.129);
    expect(byShort.FY23).toBe(6.38);
    expect(byShort.FY24).toBe(8.91);
    expect(byShort.FY25).toBe(11.246);
  });

  it('deduplicates S1081 with different date formats and logs an issue', () => {
    const fy19Events = result.events.filter((e) => e.id === 'S1081');
    expect(fy19Events).toHaveLength(1);
    expect(fy19Events[0].filed).toBe('2019-10-29');

    const dupIssue = result.issues.find((i) => i.type === 'duplicate_id');
    expect(dupIssue).toBeDefined();
    expect(dupIssue.filingId).toBe('S1081');
  });

  it('auto-converts FY23-24 unit error as an assumption and keeps original values', () => {
    const fy24 = result.years.find((y) => y.shortLabel === 'FY24');
    expect(fy24.revenueCr).toBe(8.91);
    expect(fy24.profitCr).toBe(0.77);
    expect(fy24.isUnitAssumed).toBe(true);
    expect(fy24.originalRevenue).toBe(8.91);
    expect(fy24.originalUnit).toBe('lakhs');

    const unitIssue = result.issues.find((i) => i.type === 'unit_assumption');
    expect(unitIssue).toBeDefined();
    expect(unitIssue.filingId).toBe('S1239');
    expect(unitIssue.howHandled.toLowerCase()).toContain('assumption');
  });

  it('does not flag FY17 -> FY18 growth as a unit error', () => {
    const fy17 = result.years.find((y) => y.shortLabel === 'FY17');
    const fy18 = result.years.find((y) => y.shortLabel === 'FY18');
    expect(fy17.isUnitAssumed).toBe(false);
    expect(fy18.isUnitAssumed).toBe(false);
    expect(result.issues.filter((i) => i.type.startsWith('unit_'))).toHaveLength(1);
  });

  it('uses revised accounts for FY21-22 while keeping original in timeline', () => {
    const fy22 = result.years.find((y) => y.shortLabel === 'FY22');
    expect(fy22.accountsId).toBe('S1171');
    expect(fy22.revenueCr).toBe(4.129);
    expect(fy22.profitCr).toBe(0.298);
    expect(fy22.isRevised).toBe(true);
    expect(fy22.supersededAccounts).toHaveLength(1);
    expect(fy22.supersededAccounts[0].id).toBe('S1166');
    expect(fy22.supersededAccounts[0].revenueCr).toBe(4.029);

    const origEvent = fy22.events.find((e) => e.id === 'S1166');
    expect(origEvent).toBeDefined();
    expect(origEvent.isSuperseded).toBe(true);

    const revIssue = result.issues.find((i) => i.type === 'revised_accounts');
    expect(revIssue).toBeDefined();
    expect(revIssue.filingId).toBe('S1171');
  });

  it('flags loan repaid dated before loan registered without changing the date', () => {
    const repaidEvt = result.events.find((e) => e.id === 'S1190');
    expect(repaidEvt).toBeDefined();
    expect(repaidEvt.filed).toBe('2019-06-30');
    expect(repaidEvt.dateAnomaly).toBe(true);

    const loanIssue = result.issues.find((i) => i.type === 'loan_date_order');
    expect(loanIssue).toBeDefined();
    expect(loanIssue.filingId).toBe('S1190');
  });

  it('creates an explicit gap for FY20-21 with null revenue and profit', () => {
    const fy21 = result.years.find((y) => y.shortLabel === 'FY21');
    expect(fy21).toBeDefined();
    expect(fy21.hasAccounts).toBe(false);
    expect(fy21.revenueCr).toBeNull();
    expect(fy21.profitCr).toBeNull();
  });

  it('marks annual returns as "not in this data" when absent', () => {
    const fy17 = result.years.find((y) => y.shortLabel === 'FY17');
    const fy19 = result.years.find((y) => y.shortLabel === 'FY19');
    const fy23 = result.years.find((y) => y.shortLabel === 'FY23');

    expect(fy17.annualReturn.present).toBe(true);
    expect(fy19.annualReturn.present).toBe(false);
    expect(fy19.annualReturn.label).toBe('not in this data');
    expect(fy23.annualReturn.present).toBe(true);
  });

  it('marks FY16-17 as a part year and does not headline growth from it', () => {
    const fy17 = result.years.find((y) => y.shortLabel === 'FY17');
    const fy18 = result.years.find((y) => y.shortLabel === 'FY18');
    expect(fy17.isPartYear).toBe(true);
    expect(fy18.growthPct).toBeNull();
    expect(fy18.growthSkippedPartYear).toBe(true);
  });
});

describe('analyzeFilings - general rules on synthetic datasets', () => {
  it('does not headline growth when latest comparison is against a part year', () => {
    const twoYearData = {
      company: 'NewCo Pvt Ltd',
      filings: [
        { id: 'A1', form: 'Incorporation', filed: '2023-08-15', financial_year: null, directors: ['A'], capital_inr: 100000 },
        { id: 'A2', form: 'Accounts', filed: '2024-10-15', financial_year: '2023-24', unit: 'lakhs', revenue: 10, profit: 1 },
        { id: 'A3', form: 'Accounts', filed: '2025-10-15', financial_year: '2024-25', unit: 'lakhs', revenue: 50, profit: 5 },
      ],
    };
    const res = analyzeFilings(twoYearData, { now: DEC_2026 });
    expect(res.company.headlineGrowthPct).toBeNull();
    expect(res.company.headlineGrowthNote).toContain('part year');
  });

  it('warns but does not auto-convert unit error on the first or last year', () => {
    const edgeUnitData = {
      company: 'EdgeUnit Ltd',
      filings: [
        { id: 'E1', form: 'Accounts', filed: '2023-10-15', financial_year: '2022-23', unit: 'crores', revenue: 5, profit: 0.5 },
        { id: 'E2', form: 'Accounts', filed: '2024-10-15', financial_year: '2023-24', unit: 'crores', revenue: 6, profit: 0.6 },
        { id: 'E3', form: 'Accounts', filed: '2025-10-15', financial_year: '2024-25', unit: 'lakhs', revenue: 7.2, profit: 0.7 },
      ],
    };
    const res = analyzeFilings(edgeUnitData, { now: DEC_2026 });
    const fy25 = res.years.find((y) => y.shortLabel === 'FY25');
    expect(fy25.revenueCr).toBe(0.072);
    expect(fy25.isUnitAssumed).toBe(false);
    const warn = res.issues.find((i) => i.type === 'unit_warning_edge');
    expect(warn).toBeDefined();
    expect(warn.filingId).toBe('E3');
  });

  it('respects the 30 November cut-off for missing recent FY note', () => {
    const beforeCutoff = new Date('2026-11-15T12:00:00Z');
    const res = analyzeFilings(sampleRaw, { now: beforeCutoff });
    // Before 30 Nov 2026, latest due FY is FY24-25, which IS present
    expect(res.company.missingRecentFyNote).toBeNull();
  });
});

describe('analyzeFilings - bad input and edge cases', () => {
  it('handles empty file / empty string gracefully', () => {
    const res = analyzeFilings('   ');
    expect(res.error).not.toBeNull();
    expect(res.error.title).toBe('Empty file');
  });

  it('handles invalid JSON gracefully', () => {
    const res = analyzeFilings('{ "company": "Broken", ');
    expect(res.error).not.toBeNull();
    expect(res.error.title).toBe('Invalid JSON');
  });

  it('handles missing required fields (company, filings, id, filed)', () => {
    expect(analyzeFilings({ filings: [] }).error.title).toBe('Missing company name');
    expect(analyzeFilings({ company: 'Test Ltd', filings: [] }).error.title).toBe('No filings found');
    expect(
      analyzeFilings({
        company: 'Test Ltd',
        filings: [{ form: 'Incorporation', filed: '2020-01-01' }],
      }).error.title
    ).toBe('Missing filing ID');
    expect(
      analyzeFilings({
        company: 'Test Ltd',
        filings: [{ id: 'F1', form: 'Incorporation', filed: 'not-a-date' }],
      }).error.title
    ).toBe('Invalid or missing filing date');
  });

  it('handles unknown unit and unknown form gracefully', () => {
    const badUnit = analyzeFilings({
      company: 'Test Ltd',
      filings: [
        {
          id: 'F1',
          form: 'Accounts',
          filed: '2024-10-15',
          financial_year: '2023-24',
          unit: 'millions',
          revenue: 5,
          profit: 1,
        },
      ],
    });
    expect(badUnit.error.title).toBe('Unknown unit');

    const badForm = analyzeFilings({
      company: 'Test Ltd',
      filings: [{ id: 'F2', form: 'MysteryForm', filed: '2024-10-15' }],
    });
    expect(badForm.error.title).toBe('Unknown filing form');
  });

  it('handles very long company and director names without error', () => {
    const longName = 'A'.repeat(300) + ' Private Limited';
    const res = analyzeFilings({
      company: longName,
      filings: [
        {
          id: 'L1',
          form: 'Incorporation',
          filed: '2022-05-01',
          financial_year: null,
          directors: ['D'.repeat(200)],
          capital_inr: 100000,
        },
        {
          id: 'L2',
          form: 'Accounts',
          filed: '2023-10-10',
          financial_year: '2022-23',
          unit: 'crores',
          revenue: 2.5,
          profit: 0.2,
        },
      ],
    });
    expect(res.error).toBeNull();
    expect(res.company.name).toBe(longName);
  });

  it('handles hundreds of filings across many years cleanly', () => {
    const filings = [];
    for (let i = 0; i < 400; i += 1) {
      const yr = 2005 + (i % 20);
      const nextTwo = String((yr + 1) % 100).padStart(2, '0');
      const fy = `${yr}-${nextTwo}`;
      if (i < 20) {
        filings.push({
          id: `ACC-${i}`,
          form: 'Accounts',
          filed: `${yr + 1}-10-15`,
          financial_year: fy,
          unit: 'crores',
          revenue: 1 + i * 0.5,
          profit: 0.1 + i * 0.05,
        });
      } else {
        filings.push({
          id: `EVT-${i}`,
          form: 'Share allotment',
          filed: `${yr}-06-15`,
          financial_year: null,
          shares: 100,
          raised_inr: 50000,
        });
      }
    }
    const res = analyzeFilings({ company: 'BigScale Pvt Ltd', filings }, { now: DEC_2026 });
    expect(res.error).toBeNull();
    expect(res.company.totalFilingsCount).toBe(400);
    expect(res.years).toHaveLength(20);
    expect(res.events).toHaveLength(400);
  });
});
