export type PayoutInputLine = {
  confirmationCode: string;
  reference: string;
  paidOn: string;
  amountCents: number;
  checkIn?: string;
  checkOut?: string;
  listingId?: string;
};

/** Skipped counts ignored CSV data records or a refused notice; errors identify ambiguous evidence. */
export type PayoutInputResult = { lines: PayoutInputLine[]; skipped: number; errors: string[]; warnings?: string[] };

type CsvRow = { line: number; cells: string[] };
type Detail = Omit<PayoutInputLine, 'reference' | 'paidOn'>;
type Metadata = Pick<Detail, 'checkIn' | 'checkOut' | 'listingId'>;
type DateParts = { year?: number; month: number; day: number };

const ID = /^[a-z0-9][a-z0-9_-]{0,127}$/i;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const US_DAY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const METADATA_KEYS = ['checkIn', 'checkOut', 'listingId'] as const;

function dayString(year: number, month: number, day: number): string | undefined {
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1) return;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  if (day > [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!) return;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isoDate(raw: string): string | undefined {
  const m = ISO_DAY.exec(raw);
  if (m) return dayString(Number(m[1]), Number(m[2]), Number(m[3]));
}

function reportDate(raw: string): string | undefined {
  const m = US_DAY.exec(raw);
  if (m) return dayString(Number(m[3]), Number(m[1]), Number(m[2]));
  const named = namedDate(raw);
  return named?.year !== undefined ? dayString(named.year, named.month, named.day) : isoDate(raw);
}

/** Decimal digits are assembled as cents; no floating-point currency conversion or rounding. */
function usdCents(raw: string): number | undefined {
  const value = raw.trim();
  const parentheses = value.startsWith('(') && value.endsWith(')');
  const m = /^(?:([+\-−])?\$?|\$([+\-−]))(\d+|[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d{1,2}))?$/
    .exec(parentheses ? value.slice(1, -1) : value);
  if (!m || (parentheses && (m[1] || m[2]))) return;
  const cents = Number(m[3]!.replaceAll(',', '') + (m[4] ?? '').padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return;
  const negative = parentheses || /[-−]/.test(m[1] || m[2] || '');
  return negative && cents !== 0 ? -cents : cents;
}

function csvRecords(text: string): CsvRow[] | string {
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const records: CsvRow[] = [];
  let cells: string[] = [];
  let value = '';
  let line = 1;
  let startLine = 1;
  let state: 'plain' | 'quoted' | 'closed' = 'plain';

  function finishCell() {
    cells.push(value);
    value = '';
    state = 'plain';
  }
  function finishRecord() {
    finishCell();
    if (cells.some((cell) => cell.trim())) records.push({ line: startLine, cells });
    cells = [];
  }

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (state === 'quoted') {
      if (ch === '"' && source[i + 1] === '"') {
        value += '"';
        i++;
      } else if (ch === '"') {
        state = 'closed';
      } else {
        value += ch;
        if (ch === '\n') line++;
      }
    } else if (ch === ',') {
      finishCell();
    } else if (ch === '\n') {
      finishRecord();
      startLine = ++line;
    } else if (state === 'closed') {
      if (ch !== ' ' && ch !== '\t') return `CSV line ${line}: unexpected text after a quoted field.`;
    } else if (ch === '"') {
      if (value.trim()) return `CSV line ${line}: unexpected quote in a field.`;
      value = '';
      state = 'quoted';
    } else {
      value += ch;
    }
  }
  if (state === 'quoted') return `CSV line ${startLine}: unterminated quoted field.`;
  finishRecord();
  return records;
}

type CsvTable = { rows: CsvRow[]; cell(row: CsvRow, name: string): string };
const columnKey = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, '');

function csvTable(text: string, required: string[], aliases: ReadonlyMap<string, string>): CsvTable | string {
  const records = csvRecords(text);
  if (typeof records === 'string') return records;
  const [header, ...rows] = records;
  if (!header) return 'CSV has no headers.';
  const columns = new Map<string, number>();
  for (const [index, label] of header.cells.entries()) {
    const key = columnKey(label);
    if (!key) continue;
    const canonical = aliases.get(key) ?? key;
    if (columns.has(canonical)) return `CSV line ${header.line}: duplicate or equivalent column headers.`;
    columns.set(canonical, index);
  }
  const missing = required.filter((name) => !columns.has(columnKey(name)));
  if (missing.length) return `CSV missing required columns: ${missing.join(', ')}.`;
  const ragged = rows.find((row) => row.cells.length !== header.cells.length);
  if (ragged) return `CSV line ${ragged.line}: column count differs from the header.`;
  return { rows, cell: (row, name) => row.cells[columns.get(columnKey(name)) ?? -1]?.trim() ?? '' };
}

function metadata(start: string, end: string, listing: string): Metadata | undefined {
  const checkIn = reportDate(start);
  const checkOut = reportDate(end);
  if ((start && !checkIn) || (end && !checkOut) || (checkIn && checkOut && checkIn >= checkOut)
    || (listing && !ID.test(listing))) return;
  return { ...(checkIn ? { checkIn } : {}), ...(checkOut ? { checkOut } : {}), ...(listing ? { listingId: listing } : {}) };
}

function resultWithError(error: string, skipped = 0): PayoutInputResult {
  return { lines: [], skipped, errors: [error] };
}

function sourceIssue(result: PayoutInputResult, row: CsvRow, message: string) {
  result.errors.push(`CSV line ${row.line}: ${message}.`);
}

function unposted(table: CsvTable, row: CsvRow): boolean {
  return ['Status', 'Payout Status', 'Disbursement Status', 'Payment Status'].some((name) =>
    /\b(?:unpaid|not (?:yet )?(?:paid|disbursed|sent)|scheduled|upcoming|pending|awaiting|failed|declined|void(?:ed)?|cancel(?:ed|led)|processing|in progress|on hold|reversed)\b/i
      .test(table.cell(row, name)),
  );
}

const VRBO_REQUIRED = ['Reservation ID', 'RefID', 'Payout ID', 'Disbursement Date', 'Payout', 'Currency', 'Property ID'];
const VRBO_ALIASES = new Map([
  ['checkindate', 'checkin'], ['arrivaldate', 'checkin'],
  ['checkoutdate', 'checkout'], ['departuredate', 'checkout'],
]);

function parseVrboCsv(table: CsvTable, asOf: string): PayoutInputResult {
  const { rows, cell } = table;
  const result: PayoutInputResult = { lines: [], skipped: 0, errors: [] };
  const batches = new Map<string, {
    headers: Array<{ paidOn: string; amountCents: number }>;
    details: Array<Detail & { paidOn: string; olderNet?: number }>;
  }>();
  const refBookings = new Map<string, string>();
  const components = new Map<string, string>();
  const incompleteCodes = new Set<string>();
  const unpostedBatches = new Set<string>();

  for (const row of rows) {
    const payout = cell(row, 'Payout ID').toUpperCase();
    const disbursed = cell(row, 'Disbursement Date');
    const paidOn = reportDate(disbursed);
    const type = cell(row, 'Payment Type');
    if (!payout || !disbursed || (paidOn && paidOn > asOf) || /deposit|\brdd\b/i.test(type) || unposted(table, row)) {
      if (payout && columnKey(type) === 'batchpayout') unpostedBatches.add(payout);
      result.skipped++;
      continue;
    }

    const confirmationCode = cell(row, 'Reservation ID').toUpperCase();
    const reference = cell(row, 'RefID').toUpperCase();
    const rawProperty = cell(row, 'Property ID');
    // Vrbo protects long IDs from spreadsheets changing them to scientific notation.
    const property = /^="(\d+)"$/.exec(rawProperty)?.[1] ?? rawProperty;
    const amountCents = cell(row, 'Currency').toUpperCase() === 'USD' ? usdCents(cell(row, 'Payout')) : undefined;
    if (!paidOn || !ID.test(payout) || amountCents === undefined) {
      result.skipped++;
      sourceIssue(result, row, 'invalid Vrbo payment IDs, disbursement/stay dates, property ID, or USD Payout');
      continue;
    }
    const batch = batches.get(payout) ?? { headers: [], details: [] };
    batches.set(payout, batch);
    if (columnKey(type) === 'batchpayout' && !confirmationCode && !reference) {
      if (batch.headers.some((entry) => entry.paidOn === paidOn && entry.amountCents === amountCents)) {
        result.skipped++;
      } else {
        batch.headers.push({ paidOn, amountCents });
      }
      continue;
    }

    const stay = metadata(cell(row, 'Check-in'), cell(row, 'Check-out'), property);
    if (!ID.test(confirmationCode) || !ID.test(reference) || !property || !stay) {
      result.skipped++;
      sourceIssue(result, row, 'invalid Vrbo payment IDs, disbursement/stay dates, or property ID');
      continue;
    }
    // Historical exports can reuse a RefID for a payment and its refund. It may not name two bookings.
    const previousCode = refBookings.get(reference);
    const key = JSON.stringify([reference, columnKey(type), cell(row, 'Payment Date')]);
    const commission = usdCents(cell(row, 'Commission'));
    const remittedByVrbo = usdCents(cell(row, 'Stay Tax We Remit'));
    const olderNet = commission !== undefined && remittedByVrbo !== undefined
      ? amountCents + commission + remittedByVrbo : undefined;
    const component = { confirmationCode, amountCents, ...stay, paidOn, olderNet };
    const fingerprint = JSON.stringify([payout, component]);
    const previous = components.get(key);
    if ((previousCode && previousCode !== confirmationCode) || (previous && previous !== fingerprint)) {
      if (previousCode) incompleteCodes.add(previousCode);
      incompleteCodes.add(confirmationCode);
      result.skipped++;
      sourceIssue(result, row, 'the same Vrbo RefID contains conflicting payment information');
    } else if (previous) {
      result.skipped++;
    } else {
      refBookings.set(reference, confirmationCode);
      components.set(key, fingerprint);
      batch.details.push(component);
    }
  }

  const checkTotal = (details: Detail[], total: number) =>
    details.every(({ amountCents }) => Number.isSafeInteger(amountCents)) &&
    details.reduce((sum, { amountCents }) => sum + BigInt(amountCents), 0n) === BigInt(total);
  for (const [batchId, { headers, details }] of batches) {
    if (details.length === 0) continue; // An aggregate with no booking breakdown is not booking income.
    if (unpostedBatches.has(batchId)) {
      result.skipped += details.length;
      continue;
    }
    const header = headers[0];
    const paidOn = header?.paidOn ?? details[0]!.paidOn;
    const sameDay = details.every((detail) => detail.paidOn === paidOn);
    const strip = ({ confirmationCode, amountCents, checkIn, checkOut, listingId }: Detail): Detail => ({
      confirmationCode, amountCents, ...(checkIn ? { checkIn } : {}), ...(checkOut ? { checkOut } : {}), ...(listingId ? { listingId } : {}),
    });
    const direct = details.map(strip);
    const older = details.map(({ olderNet, ...detail }) => ({ ...strip(detail), amountCents: olderNet ?? NaN }));
    let proven: Detail[] | undefined;
    if (sameDay && headers.length === 1 && header) {
      const directTies = checkTotal(direct, header.amountCents);
      const itemizedTies = checkTotal(older, header.amountCents);
      if (directTies && itemizedTies) {
        // Both totals can tie if signed deductions cancel across bookings. Do not guess their allocation.
        const net = combinePayoutDetails(direct, batchId, paidOn);
        const adjusted = combinePayoutDetails(older, batchId, paidOn);
        if (net && adjusted && net.every((line, i) => line.amountCents === adjusted[i]?.amountCents)) proven = direct;
      } else if (directTies) {
        proven = direct;
      } else if (itemizedTies) {
        // Some historical exports leave commission and remitted tax in the per-row Payout.
        // Use the itemized deductions only when they tie exactly to the sent batch.
        proven = older;
      }
    }
    const lines = proven && combinePayoutDetails(proven, batchId, paidOn);
    if (lines) {
      result.lines.push(...lines);
    } else {
      for (const detail of details) incompleteCodes.add(detail.confirmationCode);
      result.skipped += details.length;
      (result.warnings ??= []).push(`Vrbo batch ${batchId}: reservation amounts could not be tied to the disbursement. No amount was inferred.`);
    }
  }
  const before = result.lines.length;
  result.lines = result.lines.filter((line) => !incompleteCodes.has(line.confirmationCode));
  result.skipped += before - result.lines.length;
  return result;
}

const AIRBNB_REQUIRED = ['Type', 'Date', 'Confirmation code', 'Reference code', 'Currency', 'Amount', 'Paid out'];
const AIRBNB_ALIASES = new Map([
  ['reservationconfirmationcode', 'confirmationcode'], ['paidoutamount', 'paidout'],
]);
const AIRBNB_DETAIL = new Set(['reservation', 'adjustment', 'resolution', 'resolutionpayout', 'resolutionadjustment']);

/** The same reservation can have both earnings and an adjustment within one transfer. */
function combinePayoutDetails(details: Detail[], reference: string, paidOn: string): PayoutInputLine[] | undefined {
  const stays = new Map<string, { amount: bigint; metadata: Metadata }>();
  for (const { confirmationCode, amountCents, ...stay } of details) {
    const entry = stays.get(confirmationCode) ?? { amount: 0n, metadata: {} };
    for (const key of METADATA_KEYS) {
      if (entry.metadata[key] && stay[key] && entry.metadata[key] !== stay[key]) return;
    }
    entry.metadata = { ...entry.metadata, ...stay };
    entry.amount += BigInt(amountCents);
    stays.set(confirmationCode, entry);
  }
  const lines: PayoutInputLine[] = [];
  for (const [confirmationCode, { amount, metadata }] of stays) {
    const amountCents = Number(amount);
    if (!Number.isSafeInteger(amountCents)
      || (metadata.checkIn && metadata.checkOut && metadata.checkIn >= metadata.checkOut)) return;
    lines.push({ confirmationCode, reference, paidOn, amountCents, ...metadata });
  }
  return lines;
}

function parseAirbnbCsv(table: CsvTable, asOf: string): PayoutInputResult {
  const { rows, cell } = table;
  const result: PayoutInputResult = { lines: [], skipped: 0, errors: [] };
  type Group = { header: CsvRow; reference: string; details: CsvRow[] };
  const groups: Group[] = [];
  const copies = new Map<string, number>();
  const incompleteCodes = new Set<string>();
  let group: Group | undefined;

  for (const row of rows) {
    const type = columnKey(cell(row, 'Type'));
    if (type === 'payout') {
      const reference = cell(row, 'Reference code').toUpperCase();
      group = { header: row, reference, details: [] };
      groups.push(group);
      if (reference) copies.set(reference, (copies.get(reference) ?? 0) + 1);
    } else if (cell(row, 'Paid out')) {
      // An unknown transfer format must not lend the previous transfer's proof to following rows.
      group = undefined;
      result.skipped++;
      sourceIssue(result, row, 'Paid out appears outside an Airbnb Payout header');
    } else if (!AIRBNB_DETAIL.has(type) || unposted(table, row) || (reportDate(cell(row, 'Date')) ?? '') > asOf) {
      result.skipped++;
    } else if (group) {
      group.details.push(row);
    } else {
      result.skipped++;
      sourceIssue(result, row, 'no preceding Airbnb Payout header proves this transaction was paid');
    }
  }

  for (const { header, reference, details } of groups) {
    const paidOn = reportDate(cell(header, 'Date'));
    const transferCents = usdCents(cell(header, 'Paid out'));
    if (unposted(table, header) || (paidOn && paidOn > asOf) || transferCents === 0) {
      result.skipped += details.length;
      continue;
    }
    if (!paidOn || transferCents === undefined || !ID.test(reference) || cell(header, 'Currency').toUpperCase() !== 'USD'
      || (copies.get(reference) ?? 0) > 1 || cell(header, 'Confirmation code')) {
      result.skipped += details.length;
      sourceIssue(result, header, (copies.get(reference) ?? 0) > 1
        ? 'Ambiguous Airbnb transfer: the Payout reference appears more than once'
        : 'expected an Airbnb Payout header with a valid date, reference, and USD Paid out amount');
      continue;
    }

    const parsed: Detail[] = [];
    const seen = new Set<string>();
    let malformed = false;
    for (const row of details) {
      const date = cell(row, 'Date');
      const transactionDay = reportDate(date);
      const confirmationCode = cell(row, 'Confirmation code').toUpperCase();
      const detailReference = cell(row, 'Reference code').toUpperCase();
      const amountCents = cell(row, 'Currency').toUpperCase() === 'USD' ? usdCents(cell(row, 'Amount')) : undefined;
      const stay = metadata(cell(row, 'Start date'), cell(row, 'End date'), cell(row, 'Listing ID'));
      if (detailReference !== reference && copies.has(detailReference)) {
        malformed = true;
        sourceIssue(result, row, 'the Airbnb transaction Reference identifies a different transfer');
        continue;
      }
      if (!ID.test(confirmationCode) || amountCents === undefined || !stay
        || (date && (!transactionDay || transactionDay > paidOn))) {
        malformed = true;
        sourceIssue(result, row, 'invalid Airbnb confirmation code, transaction/stay dates, listing ID, or USD Amount');
        continue;
      }
      const detail = { confirmationCode, amountCents, ...stay };
      const fingerprint = JSON.stringify([detail, columnKey(cell(row, 'Type')), transactionDay,
        detailReference, cell(row, 'Details')]);
      if (seen.has(fingerprint)) {
        malformed = true;
        sourceIssue(result, row, 'ambiguous repeated Airbnb transaction in the same transfer');
        continue;
      }
      seen.add(fingerprint);
      parsed.push(detail);
    }
    if (!malformed && parsed.length === 0) continue;
    const lines = malformed ? undefined : combinePayoutDetails(parsed, reference, paidOn);
    if (lines && lines.reduce((sum, { amountCents }) => sum + BigInt(amountCents), 0n) !== BigInt(transferCents)) {
      // The export may have been filtered or the batch may have unattributed fees. Neither proves
      // an exact net for its bookings. Do not write just the other installments for those codes.
      for (const detail of parsed) incompleteCodes.add(detail.confirmationCode);
      (result.warnings ??= []).push(`Airbnb transfer ${reference}: reservation amounts do not add up to Paid out. No amount was inferred.`);
      result.skipped += details.length;
      continue;
    }
    if (lines) {
      result.lines.push(...lines);
    } else {
      result.skipped += details.length;
      if (!malformed) sourceIssue(result, header, 'Airbnb transactions disagree on stay metadata or exceed the safe amount range');
    }
  }
  const before = result.lines.length;
  result.lines = result.lines.filter((line) => !incompleteCodes.has(line.confirmationCode));
  result.skipped += before - result.lines.length;
  return result;
}

export function parseChannelPayoutCsv(platform: 'airbnb' | 'vrbo', text: string, asOf: string): PayoutInputResult {
  if (!isoDate(asOf)) return resultWithError('The payout cutoff must be a valid YYYY-MM-DD date.');
  const table = platform === 'vrbo' ? csvTable(text, VRBO_REQUIRED, VRBO_ALIASES) : csvTable(text, AIRBNB_REQUIRED, AIRBNB_ALIASES);
  if (typeof table === 'string') return resultWithError(table);
  return platform === 'vrbo' ? parseVrboCsv(table, asOf) : parseAirbnbCsv(table, asOf);
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const ENGLISH_DAY = /^(?<month>[a-z]+)\.?\s+(?<day>\d{1,2})(?:,?\s+(?<year>\d{4}))?$/i;
const DAY_MS = 86_400_000;

function namedDate(text: string): DateParts | undefined {
  const m = ENGLISH_DAY.exec(text)?.groups;
  if (!m) return;
  const name = m.month!.toLowerCase();
  const month = MONTHS.findIndex((month) => name === month || name === month.slice(0, 3)) + 1;
  const day = Number(m.day);
  const year = m.year === undefined ? undefined : Number(m.year);
  if (!dayString(year ?? 2000, month, day)) return;
  return { year, month, day };
}

function daysBetween(first: string, second: string): number {
  return (Date.parse(`${second}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / DAY_MS;
}

function sentDate(sent: DateParts, arrival: DateParts, messageDate?: string): string | undefined {
  const makeDay = (parts: DateParts, year?: number) => year === undefined ? undefined : dayString(year, parts.month, parts.day);
  const explicitSend = makeDay(sent, sent.year);
  const explicitArrival = makeDay(arrival, arrival.year);
  // The notice says "sent today"; an authenticated message's date anchors an otherwise unknown
  // year, with one day allowed for the difference between UTC and Airbnb's local date.
  const year = sent.year ?? arrival.year ?? (messageDate ? Number(messageDate.slice(0, 4)) : undefined);
  if (year === undefined) return;
  const sends = explicitSend ? [explicitSend] : [makeDay(sent, year - 1), makeDay(sent, year), makeDay(sent, year + 1)];
  const consistent = sends.filter((send): send is string => {
    if (!send || (messageDate && Math.abs(daysBetween(send, messageDate)) > 1)) return false;
    const sendYear = Number(send.slice(0, 4));
    const arrivals = explicitArrival ? [explicitArrival] : [makeDay(arrival, sendYear), makeDay(arrival, sendYear + 1)];
    return arrivals.some((eta) => {
      if (!eta || send > eta) return false;
      // With a missing year, only infer a nearby date, not a year-long rollover.
      return (explicitSend && explicitArrival) || daysBetween(send, eta) <= 31;
    });
  });
  if (consistent.length === 1) return consistent[0];
}

const NOTICE_ID = /^payout\s+id(?:\s*:\s*|\s+|$)(.*)$/i;
const NOTICE_TOTAL = /^total\s+paid(?:\s*:\s*|\s+(?=[+\-−($\d])|$)(.*)$/i;
const NOTICE_REFERENCE = /^[GM]-[A-Z0-9]{1,63}$/i;
const NOTICE_CODE = /^(?:confirmation\s+code\s*:\s*)?(HM[A-Z0-9]{7,8})$/i;
const NOTICE_MONEY = String.raw`\(?[+\-−]?\$[+\-−]?\d[\d,.]*\)?\s+USD`;
const DETAIL_MONEY = new RegExp(`^(?:(.+?)\\s+)?(${NOTICE_MONEY})$`, 'i');
const NOTICE_HEADLINE = new RegExp(`^(${NOTICE_MONEY})\\s+was\\s+sent\\s+today\\.?$`, 'i');
const NOTICE_STORY = /\byour money was sent on ([a-z]+\.?\s+\d{1,2}(?:,?\s+\d{4})?)\s+and should arrive by ([a-z]+\.?\s+\d{1,2}(?:,?\s+\d{4})?)\.(?=\s|$)/gi;
const NOTICE_STAY = /^home\s*[•·]\s*(\S+)\s+[-–—]\s+(\S+)$/i;

function noticeUsd(text: string): number | undefined {
  if (!/ USD$/i.test(text)) return;
  return usdCents(text.slice(0, -4));
}

function noticeDetail(block: string[], confirmationCode: string): Detail | undefined {
  let amount = DETAIL_MONEY.exec(block[0] ?? '');
  let label = amount?.[1] ?? '';
  let i = 1;
  if (!amount) {
    amount = DETAIL_MONEY.exec(block[1] ?? '');
    if (!amount || amount[1]) return;
    label = block[0] ?? '';
    i++;
  }
  if (/[$€£]/.test(label)) return;
  const amountCents = noticeUsd(amount[2]!);
  if (amountCents === undefined) return;
  const dates = NOTICE_STAY.exec(block[i] ?? '');
  if (dates) i++;
  const listing = /^.+\s+\((\d+)\)$/.exec(block[i] ?? '');
  if (listing) i++;
  if (i !== block.length || (!dates && !/^(?:adjustment|refund|resolution(?: (?:center|payout))?)(?:\b|$)/i.test(label))) return;
  const stay = metadata(dates?.[1] ?? '', dates?.[2] ?? '', listing?.[1] ?? '');
  if (stay) return { confirmationCode, amountCents, ...stay };
}

/**
 * Parses the English plain-text Airbnb "We sent a payout" receipt, not its sender's authenticity.
 * The optional Gmail message date is YYYY-MM-DD. `asOf` is a cutoff, not the date of archival mail.
 */
export function parseAirbnbPayoutNotice(text: string, asOf: string, messageDate?: string): PayoutInputResult {
  const refuse = (why: string) => resultWithError(`Airbnb payout notice: ${why}.`, 1);
  if (!isoDate(asOf) || (messageDate !== undefined && !isoDate(messageDate))) return refuse('invalid YYYY-MM-DD cutoff or message date');
  const rows = text.split(/\r\n?|\n/).map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const ids = rows.flatMap((row, i) => NOTICE_ID.test(row) ? [i] : []);
  const headers = rows.flatMap((row, i) => /^details\s*:?$/i.test(row) ? [i] : []);
  const totals = rows.flatMap((row, i) => NOTICE_TOTAL.test(row) ? [i] : []);
  const [id] = ids;
  const [header] = headers;
  const [total] = totals;
  if (ids.length !== 1 || headers.length !== 1 || totals.length !== 1 || !(id! < header! && header! < total!)) {
    return refuse('expected one Payout ID, Details section, and Total paid');
  }
  const reference = (NOTICE_ID.exec(rows[id!]!)?.[1] || rows[id! + 1] || '').toUpperCase();
  if (!NOTICE_REFERENCE.test(reference)) return refuse('invalid Payout ID');

  const before = rows.slice(0, id);
  const headlines = before.flatMap((row, i) => {
    const match = NOTICE_HEADLINE.exec(row) ?? NOTICE_HEADLINE.exec(`${row} ${before[i + 1] ?? ''}`);
    return match ? [match[1]!] : [];
  });
  const headlineCents = headlines.length === 1 ? noticeUsd(headlines[0]!) : undefined;
  const totalCents = noticeUsd(NOTICE_TOTAL.exec(rows[total!]!)?.[1] || rows[total! + 1] || '');
  if (headlineCents === undefined || headlineCents <= 0 || headlineCents !== totalCents) {
    return refuse('the sent amount and Total paid must agree in USD');
  }
  const stories = [...before.join(' ').matchAll(NOTICE_STORY)];
  const sent = stories.length === 1 ? namedDate(stories[0]![1]!) : undefined;
  const arrival = stories.length === 1 ? namedDate(stories[0]![2]!) : undefined;
  const paidOn = sent && arrival && sentDate(sent, arrival, messageDate);
  if (!paidOn) return refuse('the sent date is invalid or its year cannot be established');
  if (paidOn > asOf) return { lines: [], skipped: 1, errors: [] };

  const details: Detail[] = [];
  let block: string[] = [];
  for (const row of rows.slice(header! + 1, total!)) {
    const code = NOTICE_CODE.exec(row)?.[1];
    if (code) {
      const detail = noticeDetail(block, code.toUpperCase());
      if (!detail) return refuse('a detail line cannot be attributed to an exact reservation code, stay, and USD amount');
      details.push(detail);
      block = [];
    } else {
      block.push(row);
    }
  }
  if (!details.length || block.length) return refuse('the Details section contains an unattributed transaction');
  const sum = details.reduce((cents, detail) => cents + BigInt(detail.amountCents), 0n);
  if (sum !== BigInt(headlineCents)) return refuse('reservation amounts do not add up to Total paid');
  const lines = combinePayoutDetails(details, reference, paidOn);
  return lines
    ? { lines, skipped: 0, errors: [] }
    : refuse('transactions disagree on stay metadata or exceed the safe amount range');
}
