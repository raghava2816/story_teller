const UNIT_DIVISORS = {
  rupee: 1e7,
  rupees: 1e7,
  lakh: 100,
  lakhs: 100,
  crore: 1,
  crores: 1,
};

const KNOWN_FORMS = new Set([
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Loan repaid',
  'Director joined',
  'Director left',
]);

function round6(num) {
  return Math.round(num * 1e6) / 1e6;
}

/**
 * Parse YYYY-MM-DD or DD/MM/YYYY into { iso, year, month, day } or null if invalid.
 */
export function parseDate(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  let year;
  let month;
  let day;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else {
    return null;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { iso, year, month, day };
}

/**
 * Format an ISO date (YYYY-MM-DD) as "11 Jul 2016".
 */
export function formatDate(iso) {
  const parsed = parseDate(iso);
  if (!parsed) return String(iso ?? '');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${parsed.day} ${months[parsed.month - 1]} ${parsed.year}`;
}

/**
 * Convert an Indian FY string like "2016-17" into { fy, startYear, endYear, shortLabel, displayLabel }.
 */
export function parseFy(fyStr) {
  if (typeof fyStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})$/.exec(fyStr.trim());
  if (!match) return null;
  const startYear = Number(match[1]);
  const endTwo = Number(match[2]);
  if ((startYear + 1) % 100 !== endTwo) return null;
  return {
    fy: `${startYear}-${match[2]}`,
    startYear,
    endYear: startYear + 1,
    shortLabel: `FY${match[2]}`,
    displayLabel: `FY${String(startYear).slice(-2)}-${match[2]}`,
  };
}

/**
 * Determine the Indian FY string ("YYYY-YY") for a parsed date.
 */
export function dateToFy(parsedDate) {
  const startYear = parsedDate.month >= 4 ? parsedDate.year : parsedDate.year - 1;
  const endTwo = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endTwo}`;
}

/**
 * Format a startYear into "YYYY-YY".
 */
function startYearToFy(startYear) {
  const endTwo = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endTwo}`;
}

/**
 * Determine the latest completed Indian FY whose accounts would normally be due,
 * using 30 November after the March 31 year-end as the cut-off.
 */
export function getLatestDueFy(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  // For FY (Y-1)-Y ending 31 Mar Y, cut-off is 30 Nov Y.
  // After 30 Nov Y (i.e. Dec Y), FY (Y-1)-Y is due.
  // Before or on 30 Nov Y, FY (Y-2)-(Y-1) is the latest due FY.
  const latestDueEndYear = month === 12 || (month === 11 && day > 30) ? year : year - 1;
  const startYear = latestDueEndYear - 1;
  return parseFy(startYearToFy(startYear));
}

function normalizeUnit(unit) {
  if (typeof unit !== 'string') return null;
  const key = unit.trim().toLowerCase();
  return UNIT_DIVISORS[key] ? key : null;
}

function toCrores(value, unit) {
  const divisor = UNIT_DIVISORS[unit];
  return round6(value / divisor);
}

function formatInrShort(amountInr) {
  if (typeof amountInr !== 'number' || Number.isNaN(amountInr)) return 'unknown amount';
  if (Math.abs(amountInr) >= 1e7) {
    return `₹${round6(amountInr / 1e7)} Cr`;
  }
  if (Math.abs(amountInr) >= 1e5) {
    return `₹${round6(amountInr / 1e5)} L`;
  }
  return `₹${amountInr.toLocaleString('en-IN')}`;
}

function makeError(title, message, details = null) {
  return {
    error: { title, message, details },
    company: null,
    years: [],
    events: [],
    issues: [],
  };
}

/**
 * Pure function that transforms raw filings JSON (object or JSON string) into
 * { company, years, events, issues } (or { error, ... } on invalid input).
 */
export function analyzeFilings(rawInput, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();

  let data = rawInput;
  if (typeof rawInput === 'string') {
    if (!rawInput.trim()) {
      return makeError(
        'Empty file',
        'The uploaded file is empty. Please choose a valid filings JSON file.'
      );
    }
    try {
      data = JSON.parse(rawInput);
    } catch {
      return makeError(
        'Invalid JSON',
        'We could not read this file as JSON. Please check for syntax errors and try again.'
      );
    }
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return makeError(
      'Invalid data format',
      'Expected a JSON object with "company" and "filings" fields.'
    );
  }

  if (typeof data.company !== 'string' || !data.company.trim()) {
    return makeError(
      'Missing company name',
      'The JSON data is missing a valid "company" name.'
    );
  }

  if (!Array.isArray(data.filings) || data.filings.length === 0) {
    return makeError(
      'No filings found',
      'The JSON data must include a non-empty "filings" list.'
    );
  }

  const companyName = data.company.trim();
  const issues = [];

  // 1. Validate each filing & deduplicate by filing id
  const seenById = new Map();
  const dedupedFilings = [];

  for (let i = 0; i < data.filings.length; i += 1) {
    const f = data.filings[i];
    if (!f || typeof f !== 'object' || Array.isArray(f)) {
      return makeError(
        'Invalid filing entry',
        `Filing at position ${i + 1} is not a valid object.`
      );
    }

    if (typeof f.id !== 'string' || !f.id.trim()) {
      return makeError(
        'Missing filing ID',
        `Filing at position ${i + 1} is missing an "id" field.`
      );
    }
    const id = f.id.trim();

    if (typeof f.form !== 'string' || !KNOWN_FORMS.has(f.form.trim())) {
      return makeError(
        'Unknown filing form',
        `Filing ${id} has an unknown form "${f.form ?? ''}". Supported forms: ${Array.from(KNOWN_FORMS).join(', ')}.`
      );
    }
    const form = f.form.trim();

    const parsedDate = parseDate(f.filed);
    if (!parsedDate) {
      return makeError(
        'Invalid or missing filing date',
        `Filing ${id} (${form}) has an invalid "filed" date: "${f.filed ?? ''}". Expected YYYY-MM-DD or DD/MM/YYYY.`
      );
    }

    let fyInfo = null;
    if (f.financial_year !== null && f.financial_year !== undefined) {
      fyInfo = parseFy(f.financial_year);
      if (!fyInfo) {
        return makeError(
          'Invalid financial year',
          `Filing ${id} (${form}) has an invalid "financial_year": "${f.financial_year}". Expected format like "2023-24".`
        );
      }
    }

    if (form === 'Accounts') {
      if (!fyInfo) {
        return makeError(
          'Missing financial year',
          `Accounts filing ${id} is missing a valid "financial_year".`
        );
      }
      const normUnit = normalizeUnit(f.unit);
      if (!normUnit) {
        return makeError(
          'Unknown unit',
          `Accounts filing ${id} (${fyInfo.displayLabel}) has an unknown unit "${f.unit ?? ''}". Supported units: rupees, lakhs, crores.`
        );
      }
      if (
        typeof f.revenue !== 'number' ||
        !Number.isFinite(f.revenue) ||
        typeof f.profit !== 'number' ||
        !Number.isFinite(f.profit)
      ) {
        return makeError(
          'Missing financial figures',
          `Accounts filing ${id} (${fyInfo.displayLabel}) must have numeric "revenue" and "profit" values.`
        );
      }
    }

    if (form === 'Annual return' && !fyInfo) {
      return makeError(
        'Missing financial year',
        `Annual return filing ${id} is missing a valid "financial_year".`
      );
    }

    const normalized = {
      ...f,
      id,
      form,
      filedIso: parsedDate.iso,
      parsedDate,
      fy: fyInfo ? fyInfo.fy : dateToFy(parsedDate),
      explicitFy: fyInfo ? fyInfo.fy : null,
      unitNormalized: form === 'Accounts' ? normalizeUnit(f.unit) : null,
    };

    if (seenById.has(id)) {
      const existing = seenById.get(id);
      existing.count += 1;
      existing.rawDates.add(f.filed);
      continue;
    }

    const record = { filing: normalized, count: 1, rawDates: new Set([f.filed]) };
    seenById.set(id, record);
    dedupedFilings.push(record);
  }

  for (const record of seenById.values()) {
    if (record.count > 1) {
      const { filing, count, rawDates } = record;
      const dateList = Array.from(rawDates).join(' and ');
      issues.push({
        type: 'duplicate_id',
        filingId: filing.id,
        title: `Duplicate filing ID (${filing.id})`,
        what: `Filing ${filing.id} (${filing.form}) appeared ${count} times (${dateList}).`,
        howHandled: `Counted once using normalized date ${formatDate(filing.filedIso)}.`,
      });
    }
  }

  const filings = dedupedFilings.map((r) => r.filing);

  // 2. Identify Incorporation & part-year first FY
  const incorpFiling = filings.find((f) => f.form === 'Incorporation') || null;
  let partYearFy = null;
  let partYearReason = null;
  if (incorpFiling) {
    const { month, day } = incorpFiling.parsedDate;
    if (month > 4 || (month === 4 && day > 1)) {
      partYearFy = incorpFiling.fy;
      partYearReason = `Incorporated on ${formatDate(incorpFiling.filedIso)} (part year)`;
    }
  }

  // 3. Group Accounts by FY and handle Revised accounts
  const accountsByFy = new Map();
  const supersededAccountsByFy = new Map();

  for (const f of filings) {
    if (f.form !== 'Accounts') continue;
    const list = accountsByFy.get(f.fy) || [];
    list.push(f);
    accountsByFy.set(f.fy, list);
  }

  const activeAccountsByFy = new Map();
  for (const [fy, list] of accountsByFy.entries()) {
    if (list.length === 1) {
      activeAccountsByFy.set(fy, list[0]);
      continue;
    }

    // Sort so revised note or latest filed date wins
    const sorted = [...list].sort((a, b) => {
      const aRev = typeof a.note === 'string' && /revised/i.test(a.note) ? 1 : 0;
      const bRev = typeof b.note === 'string' && /revised/i.test(b.note) ? 1 : 0;
      if (aRev !== bRev) return bRev - aRev;
      return b.filedIso.localeCompare(a.filedIso);
    });

    const chosen = sorted[0];
    const originals = sorted.slice(1);
    activeAccountsByFy.set(fy, chosen);
    supersededAccountsByFy.set(fy, originals);

    const fyDisplay = parseFy(fy).displayLabel;
    const origDesc = originals
      .map((o) => `${o.id} (revenue ${o.revenue} ${o.unit})`)
      .join(', ');

    issues.push({
      type: 'revised_accounts',
      filingId: chosen.id,
      title: `Revised accounts for ${fyDisplay}`,
      what: `Multiple accounts filings were found for ${fyDisplay}: ${origDesc} and revised ${chosen.id} (revenue ${chosen.revenue} ${chosen.unit}).`,
      howHandled: `Used revised filing ${chosen.id} for headline and chart figures; original filing (${originals.map((o) => o.id).join(', ')}) is still shown in the timeline.`,
    });
  }

  // 4. Unit conversion & general outlier detection
  const sortedAccountFys = Array.from(activeAccountsByFy.keys()).sort();
  const convertedAccountsByFy = new Map();

  for (const fy of sortedAccountFys) {
    const acc = activeAccountsByFy.get(fy);
    convertedAccountsByFy.set(fy, {
      ...acc,
      revenueCr: toCrores(acc.revenue, acc.unitNormalized),
      profitCr: toCrores(acc.profit, acc.unitNormalized),
      effectiveUnit: acc.unitNormalized,
      isUnitAssumed: false,
      unitWarning: null,
    });
  }

  for (let i = 0; i < sortedAccountFys.length; i += 1) {
    const fy = sortedAccountFys[i];
    const curr = convertedAccountsByFy.get(fy);
    const currRev = curr.revenueCr;
    if (currRev <= 0) continue;

    const hasPrev = i > 0;
    const hasNext = i < sortedAccountFys.length - 1;
    const fyDisplay = parseFy(fy).displayLabel;

    if (hasPrev && hasNext) {
      const prevRev = convertedAccountsByFy.get(sortedAccountFys[i - 1]).revenueCr;
      const nextRev = convertedAccountsByFy.get(sortedAccountFys[i + 1]).revenueCr;

      if (prevRev > 0 && nextRev > 0) {
        const tooLow = prevRev > 20 * currRev && nextRev > 20 * currRev;
        const tooHigh = currRev > 20 * prevRev && currRev > 20 * nextRev;

        if (tooLow || tooHigh) {
          const candidates = ['rupees', 'lakhs', 'crores'].filter((u) => u !== curr.unitNormalized);
          const geoMean = Math.sqrt(prevRev * nextRev);
          let bestUnit = null;
          let bestDist = Infinity;

          for (const cand of candidates) {
            const candRev = toCrores(curr.revenue, cand);
            if (candRev <= 0) continue;
            const ratioPrev = Math.max(candRev / prevRev, prevRev / candRev);
            const ratioNext = Math.max(candRev / nextRev, nextRev / candRev);
            if (ratioPrev <= 20 && ratioNext <= 20) {
              const dist = Math.abs(Math.log(candRev / geoMean));
              if (dist < bestDist) {
                bestDist = dist;
                bestUnit = cand;
              }
            }
          }

          if (bestUnit) {
            const newRevCr = toCrores(curr.revenue, bestUnit);
            const newProfitCr = toCrores(curr.profit, bestUnit);
            convertedAccountsByFy.set(fy, {
              ...curr,
              revenueCr: newRevCr,
              profitCr: newProfitCr,
              effectiveUnit: bestUnit,
              isUnitAssumed: true,
            });

            issues.push({
              type: 'unit_assumption',
              filingId: curr.id,
              title: `Likely unit error in ${fyDisplay} (${curr.id})`,
              what: `Filing ${curr.id} reports revenue as ${curr.revenue} ${curr.unit} (${currRev} Cr), which is more than 20× lower/higher than both neighboring years (${prevRev} Cr and ${nextRev} Cr).`,
              howHandled: `Our guess: treated ${curr.revenue} ${curr.unit} (and profit ${curr.profit} ${curr.unit}) as ${bestUnit} (${newRevCr} Cr), and labeled this as an assumption.`,
            });
          }
        }
      }
    } else if (sortedAccountFys.length >= 2) {
      // First or last year: warn only, do not auto-convert
      const neighborFy = hasPrev ? sortedAccountFys[i - 1] : sortedAccountFys[i + 1];
      const neighborRev = convertedAccountsByFy.get(neighborFy).revenueCr;
      if (neighborRev > 0) {
        const ratio = Math.max(currRev / neighborRev, neighborRev / currRev);
        if (ratio > 20) {
          const candidates = ['rupees', 'lakhs', 'crores'].filter((u) => u !== curr.unitNormalized);
          const matchingUnit = candidates.find((cand) => {
            const candRev = toCrores(curr.revenue, cand);
            return candRev > 0 && Math.max(candRev / neighborRev, neighborRev / candRev) <= 5;
          });
          if (matchingUnit) {
            curr.unitWarning = `Reported as ${curr.revenue} ${curr.unit} (${currRev} Cr), which is >20× off the adjacent year.`;
            issues.push({
              type: 'unit_warning_edge',
              filingId: curr.id,
              title: `Possible unit mismatch in ${fyDisplay} (${curr.id})`,
              what: `Filing ${curr.id} reports revenue as ${curr.revenue} ${curr.unit} (${currRev} Cr), over 20× off the neighboring year (${neighborRev} Cr).`,
              howHandled: `Left unchanged as ${curr.revenue} ${curr.unit} because there is only one neighboring year to compare against.`,
            });
          }
        }
      }
    }
  }

  // 5. Loan registered vs Loan repaid sequence check
  const registeredLoans = filings.filter((f) => f.form === 'Loan registered');
  const repaidLoans = filings.filter((f) => f.form === 'Loan repaid');
  const anomalousLoanIds = new Set();

  for (const repaid of repaidLoans) {
    const match =
      registeredLoans.find(
        (reg) => reg.lender === repaid.lender && reg.amount_inr === repaid.amount_inr
      ) || registeredLoans.find((reg) => reg.lender === repaid.lender);

    if (match && repaid.filedIso < match.filedIso) {
      anomalousLoanIds.add(repaid.id);
      issues.push({
        type: 'loan_date_order',
        filingId: repaid.id,
        title: `Loan repaid dated before loan registered (${repaid.id})`,
        what: `Loan repayment ${repaid.id} for ${repaid.lender || 'lender'} (${formatInrShort(repaid.amount_inr)}) is dated ${formatDate(repaid.filedIso)}, which is before the loan registration ${match.id} (${formatDate(match.filedIso)}).`,
        howHandled: `Kept the original filing date (${formatDate(repaid.filedIso)}) unchanged and flagged the date conflict.`,
      });
    }
  }

  // 6. Build continuous years array (including missing intermediate FYs)
  const allStartYears = filings.map((f) => parseFy(f.fy).startYear);
  const minStartYear = Math.min(...allStartYears);
  const maxStartYear = Math.max(...allStartYears);

  const annualReturnsByFy = new Map();
  for (const f of filings) {
    if (f.form === 'Annual return') {
      annualReturnsByFy.set(f.fy, f);
    }
  }

  const eventsByFy = new Map();
  const allEvents = [];

  for (const f of filings) {
    let summary = '';
    if (f.form === 'Incorporation') {
      const dirs = Array.isArray(f.directors) ? f.directors.join(' and ') : 'founders';
      summary = `Company incorporated with ${dirs} and ${formatInrShort(f.capital_inr)} capital.`;
    } else if (f.form === 'Accounts') {
      const isSuperseded =
        supersededAccountsByFy.has(f.fy) &&
        supersededAccountsByFy.get(f.fy).some((o) => o.id === f.id);
      const active = convertedAccountsByFy.get(f.fy);
      if (isSuperseded) {
        const origRevCr = toCrores(f.revenue, f.unitNormalized);
        const origProfCr = toCrores(f.profit, f.unitNormalized);
        summary = `Original accounts filed: revenue ₹${origRevCr} Cr, profit ₹${origProfCr} Cr (${f.revenue} ${f.unit}) — later revised.`;
      } else if (active && active.isUnitAssumed) {
        summary = `Accounts filed: ₹${active.revenueCr} Cr revenue, ₹${active.profitCr} Cr profit (assumed crores; originally listed as ${f.revenue} ${f.unit}).`;
      } else if (active) {
        summary = `${f.note ? `${f.note} accounts` : 'Accounts'} filed: ₹${active.revenueCr} Cr revenue, ₹${active.profitCr} Cr profit (reported as ${f.revenue} ${f.unit}).`;
      }
    } else if (f.form === 'Annual return') {
      summary = `Annual return filed (${f.shareholders ?? 'unknown'} shareholders).`;
    } else if (f.form === 'Share allotment') {
      summary = `Allotted ${Number(f.shares).toLocaleString('en-IN')} shares, raising ${formatInrShort(f.raised_inr)}.`;
    } else if (f.form === 'Loan registered') {
      summary = `Registered a ${formatInrShort(f.amount_inr)} loan with ${f.lender || 'lender'}.`;
    } else if (f.form === 'Loan repaid') {
      summary = `Recorded repayment of ${formatInrShort(f.amount_inr)} loan to ${f.lender || 'lender'}${anomalousLoanIds.has(f.id) ? ' (dated before registration)' : ''}.`;
    } else if (f.form === 'Director joined') {
      summary = `${f.name || 'A director'} joined as director.`;
    } else if (f.form === 'Director left') {
      summary = `${f.name || 'A director'} stepped down as director.`;
    }

    const evt = {
      id: f.id,
      form: f.form,
      filed: f.filedIso,
      filedFormatted: formatDate(f.filedIso),
      fy: f.fy,
      fyDisplay: parseFy(f.fy).displayLabel,
      summary,
      dateAnomaly: anomalousLoanIds.has(f.id),
      isSuperseded:
        f.form === 'Accounts' &&
        supersededAccountsByFy.has(f.fy) &&
        supersededAccountsByFy.get(f.fy).some((o) => o.id === f.id),
    };

    allEvents.push(evt);
    const list = eventsByFy.get(f.fy) || [];
    list.push(evt);
    eventsByFy.set(f.fy, list);
  }

  allEvents.sort((a, b) => a.filed.localeCompare(b.filed) || a.id.localeCompare(b.id));

  const years = [];
  let prevActiveAccountsYear = null;

  for (let sy = minStartYear; sy <= maxStartYear; sy += 1) {
    const fy = startYearToFy(sy);
    const fyInfo = parseFy(fy);
    const acc = convertedAccountsByFy.get(fy) || null;
    const ar = annualReturnsByFy.get(fy) || null;
    const originals = supersededAccountsByFy.get(fy) || [];
    const fyEvents = (eventsByFy.get(fy) || []).sort(
      (a, b) => a.filed.localeCompare(b.filed) || a.id.localeCompare(b.id)
    );
    const isPartYear = fy === partYearFy;

    let growthPct = null;
    let growthSkippedPartYear = false;
    if (acc && prevActiveAccountsYear && prevActiveAccountsYear.revenueCr > 0) {
      if (prevActiveAccountsYear.isPartYear) {
        growthSkippedPartYear = true;
      } else {
        growthPct = round6(
          ((acc.revenueCr - prevActiveAccountsYear.revenueCr) / prevActiveAccountsYear.revenueCr) * 100
        );
      }
    }

    const yearEntry = {
      fy: fyInfo.fy,
      shortLabel: fyInfo.shortLabel,
      displayLabel: fyInfo.displayLabel,
      startYear: sy,
      hasAccounts: Boolean(acc),
      revenueCr: acc ? acc.revenueCr : null,
      profitCr: acc ? acc.profitCr : null,
      accountsId: acc ? acc.id : null,
      originalRevenue: acc ? acc.revenue : null,
      originalProfit: acc ? acc.profit : null,
      originalUnit: acc ? acc.unit : null,
      effectiveUnit: acc ? acc.effectiveUnit : null,
      isUnitAssumed: acc ? acc.isUnitAssumed : false,
      isRevised: originals.length > 0,
      supersededAccounts: originals.map((o) => ({
        id: o.id,
        filed: o.filedIso,
        revenueCr: toCrores(o.revenue, o.unitNormalized),
        profitCr: toCrores(o.profit, o.unitNormalized),
        originalRevenue: o.revenue,
        originalProfit: o.profit,
        originalUnit: o.unit,
      })),
      isPartYear,
      partYearReason: isPartYear ? partYearReason : null,
      growthPct,
      growthSkippedPartYear,
      annualReturn: ar
        ? {
            present: true,
            id: ar.id,
            filed: ar.filedIso,
            shareholders: ar.shareholders ?? null,
          }
        : {
            present: false,
            label: 'not in this data',
          },
      events: fyEvents,
    };

    years.push(yearEntry);
    if (acc) {
      prevActiveAccountsYear = yearEntry;
    }
  }

  // 7. Compute Company Headline & Summary
  const accountYears = years.filter((y) => y.hasAccounts);
  const latestYear = accountYears.length > 0 ? accountYears[accountYears.length - 1] : null;
  const prevAccountYear = accountYears.length > 1 ? accountYears[accountYears.length - 2] : null;

  const latestDueFy = getLatestDueFy(now);
  let missingRecentFyNote = null;
  if (latestYear && latestYear.startYear < latestDueFy.startYear) {
    const nextExpected = parseFy(startYearToFy(latestYear.startYear + 1));
    missingRecentFyNote = `No accounts for ${nextExpected.displayLabel} in this data.`;
  } else if (!latestYear) {
    missingRecentFyNote = `No accounts for ${latestDueFy.displayLabel} in this data.`;
  }

  let headlineGrowthPct = null;
  let headlineGrowthNote = null;
  if (latestYear && prevAccountYear && prevAccountYear.revenueCr > 0) {
    if (prevAccountYear.isPartYear) {
      headlineGrowthNote = `Growth not headlined from ${prevAccountYear.displayLabel} (part year).`;
    } else {
      headlineGrowthPct = round6(
        ((latestYear.revenueCr - prevAccountYear.revenueCr) / prevAccountYear.revenueCr) * 100
      );
      headlineGrowthNote = `vs ${prevAccountYear.displayLabel}`;
    }
  }

  const startYearLabel = incorpFiling
    ? formatDate(incorpFiling.filedIso)
    : years.length > 0
      ? years[0].displayLabel
      : 'unknown date';

  let summarySentence = `${companyName} has ${filings.length} unique filings`;
  if (latestYear) {
    summarySentence = `${companyName}${incorpFiling ? `, incorporated on ${startYearLabel},` : ''} reported ₹${latestYear.revenueCr} Cr in revenue and ₹${latestYear.profitCr} Cr in profit for ${latestYear.displayLabel}.`;
  }

  return {
    error: null,
    company: {
      name: companyName,
      summary: summarySentence,
      incorporatedOn: incorpFiling ? incorpFiling.filedIso : null,
      totalFilingsCount: filings.length,
      latestFy: latestYear ? latestYear.displayLabel : null,
      latestRevenueCr: latestYear ? latestYear.revenueCr : null,
      latestProfitCr: latestYear ? latestYear.profitCr : null,
      latestIsUnitAssumed: latestYear ? latestYear.isUnitAssumed : false,
      headlineGrowthPct,
      headlineGrowthNote,
      missingRecentFyNote,
    },
    years,
    events: allEvents,
    issues,
  };
}
