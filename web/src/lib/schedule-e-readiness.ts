/**
 * Schedule E document-readiness checklist for Ranch, River, and Lindon.
 *
 * Organizational checklist only. This is not tax advice and it is not a tax return.
 * It tracks whether source documents are gathered. It does not calculate income,
 * deductions, refunds, or tax, and it never invents dollar amounts or taxpayer
 * identification numbers.
 *
 * Ranch and River are 50/50 after the management fee to Brandon.
 * Lindon is 100% Brandon and has no partner-statement line.
 * A partner session (`hideLindon`) omits Lindon. Saving that session leaves Lindon
 * rows already stored under `uml-schedule-e-readiness-v1` untouched.
 */
import { MANAGEMENT_FEE_LABEL } from './owner-fee';

export const SCHEDULE_E_STORAGE_KEY = 'uml-schedule-e-readiness-v1';

export const SCHEDULE_E_HOUSES = ['ranch', 'river', 'lindon'] as const;
export type ScheduleEHouseId = (typeof SCHEDULE_E_HOUSES)[number];

export const SCHEDULE_E_CATEGORIES = [
  'income_1099k_payouts',
  'management_fee_statement',
  'cleaning_maintenance',
  'utilities_internet',
  'insurance_policy',
  'property_tax_bill',
  'mortgage_1098',
  'repairs_vs_capex',
  'personal_use_nights_log',
  'partner_statement_reconciliation',
] as const;
export type ScheduleECategory = (typeof SCHEDULE_E_CATEGORIES)[number];

export const ITEM_STATUSES = ['missing', 'in_progress', 'ready', 'not_applicable'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const MIN_TAX_YEAR = 2015;
export const MAX_TAX_YEAR = 2100;
export const DOC_NOTE_MAX = 160;
export const REDACTED_NOTE = '[redacted]';

export const CHECKLIST_TITLE = 'CPA Packet Checklist';

export const CHECKLIST_DISCLAIMER =
  'Organizational checklist only. This is not tax advice and it is not a tax return. It tracks whether source documents are gathered. It does not calculate income, deductions, refunds, or tax.';

export const PARTNER_OWNERSHIP = `50/50 after a ${MANAGEMENT_FEE_LABEL} management fee to Brandon`;
export const LINDON_OWNERSHIP = '100% Brandon';

export const HOUSE_LABEL: Record<ScheduleEHouseId, string> = {
  ranch: 'Ranch House',
  river: 'River House',
  lindon: 'Lindon House',
};

export const CATEGORY_LABEL: Record<ScheduleECategory, string> = {
  income_1099k_payouts: 'Income: 1099-K and payout reports',
  management_fee_statement: 'Management fee statement',
  cleaning_maintenance: 'Cleaning and maintenance',
  utilities_internet: 'Utilities and internet',
  insurance_policy: 'Insurance policy',
  property_tax_bill: 'Property tax bill',
  mortgage_1098: 'Mortgage Form 1098',
  repairs_vs_capex: 'Repairs versus capital improvements',
  personal_use_nights_log: 'Personal-use nights log',
  partner_statement_reconciliation: 'Partner statement reconciliation',
};

export const STATUS_LABEL: Record<ItemStatus, string> = {
  missing: 'Missing',
  in_progress: 'In progress',
  ready: 'Ready',
  not_applicable: 'Not applicable',
};

const CATEGORY_DETAIL: Record<ScheduleECategory, string> = {
  income_1099k_payouts: 'Gather each platform 1099-K and the matching payout report. This line does not total income.',
  management_fee_statement: 'Gather the management-fee statement for the tax year. This line does not compute the fee.',
  cleaning_maintenance: 'Gather cleaning and maintenance invoices for the tax year.',
  utilities_internet: 'Gather utility and internet bills for the tax year.',
  insurance_policy: 'Gather the insurance policy or binder that covers the tax year.',
  property_tax_bill: 'Gather the property tax bill for the tax year.',
  mortgage_1098: 'Gather Form 1098, or mark not applicable when there is no mortgage. This line does not record interest.',
  repairs_vs_capex:
    'Gather repair invoices beside capital-improvement invoices for the CPA to classify. This line does not decide which is which.',
  personal_use_nights_log: 'Gather the nights log the CPA will use. This line does not count nights.',
  partner_statement_reconciliation: `Reconcile the partner statement to the 50/50 split after the ${MANAGEMENT_FEE_LABEL} management fee to Brandon. This line does not compute a payout.`,
};

export type StoredItem = {
  taxYear: number;
  house: ScheduleEHouseId;
  category: ScheduleECategory;
  status: ItemStatus;
  note: string;
};

export type ScheduleELedger = {
  version: 1;
  items: StoredItem[];
};

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type ChecklistItemView = {
  house: ScheduleEHouseId;
  category: ScheduleECategory;
  label: string;
  detail: string;
  status: ItemStatus;
  note: string;
  complete: boolean;
};

export type HouseChecklist = {
  house: ScheduleEHouseId;
  label: string;
  ownership: string;
  items: ChecklistItemView[];
  total: number;
  complete: number;
  percent: number;
  missing: ChecklistItemView[];
  readyCount: number;
  inProgressCount: number;
  notApplicableCount: number;
};

export type YearChecklist = {
  taxYear: number;
  hideLindon: boolean;
  houses: HouseChecklist[];
  total: number;
  complete: number;
  percent: number;
  missing: ChecklistItemView[];
  disclaimer: string;
};

export function isScheduleEHouse(value: unknown): value is ScheduleEHouseId {
  return value === 'ranch' || value === 'river' || value === 'lindon';
}

export function isScheduleECategory(value: unknown): value is ScheduleECategory {
  return typeof value === 'string' && (SCHEDULE_E_CATEGORIES as readonly string[]).includes(value);
}

export function isItemStatus(value: unknown): value is ItemStatus {
  return value === 'missing' || value === 'in_progress' || value === 'ready' || value === 'not_applicable';
}

export function categoriesForHouse(house: ScheduleEHouseId): ScheduleECategory[] {
  if (house === 'lindon') {
    return SCHEDULE_E_CATEGORIES.filter((category) => category !== 'partner_statement_reconciliation');
  }
  return [...SCHEDULE_E_CATEGORIES];
}

/** Only an explicit `true` hides Lindon. Ranch and River stay in that order. */
export function visibleHouses(hideLindon?: boolean): ScheduleEHouseId[] {
  if (hideLindon === true) return ['ranch', 'river'];
  return [...SCHEDULE_E_HOUSES];
}

export function ownershipLine(house: ScheduleEHouseId): string {
  return house === 'lindon' ? LINDON_OWNERSHIP : PARTNER_OWNERSHIP;
}

export function categoryDetail(category: ScheduleECategory, house: ScheduleEHouseId): string {
  if (!categoriesForHouse(house).includes(category)) return '';
  if (category === 'management_fee_statement' && house !== 'lindon') {
    return `Gather the statement for the ${MANAGEMENT_FEE_LABEL} management fee to Brandon, taken before the 50/50 split. This line does not compute the fee.`;
  }
  if (category === 'management_fee_statement') {
    return 'Gather management documents for this house. The Ranch and River partner fee does not apply. This line does not compute a fee.';
  }
  return CATEGORY_DETAIL[category];
}

/** `ready` and `not_applicable` are complete. `missing` and `in_progress` are not. */
export function isCompleteStatus(status: ItemStatus): boolean {
  return status === 'ready' || status === 'not_applicable';
}

/**
 * Whole-number percent. Returns 0 when there is nothing to count.
 * The portfolio percent is complete items divided by all visible items, not an average of house percents.
 */
export function completionPercent(complete: number, total: number): number {
  if (!Number.isFinite(complete) || !Number.isFinite(total) || total <= 0 || complete <= 0) return 0;
  if (complete >= total) return 100;
  return Math.round((complete / total) * 100);
}

function acceptYear(year: unknown): number | null {
  if (typeof year === 'number') {
    if (!Number.isInteger(year) || year < MIN_TAX_YEAR || year > MAX_TAX_YEAR) return null;
    return year;
  }
  if (typeof year !== 'string') return null;
  const trimmed = year.trim();
  if (trimmed === '' || trimmed === '-') return null;
  const body = trimmed.startsWith('-') ? trimmed.slice(1) : trimmed;
  if (body.length === 0 || ![...body].every((char) => char >= '0' && char <= '9')) return null;
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < MIN_TAX_YEAR || value > MAX_TAX_YEAR) return null;
  return value;
}

export function resolveTaxYear(year?: unknown, fallback?: unknown): number {
  const primary = acceptYear(year);
  if (primary != null) return primary;
  const secondary = acceptYear(fallback);
  if (secondary != null) return secondary;
  const today = acceptYear(new Date().getFullYear());
  return today ?? MIN_TAX_YEAR;
}

export function scrubDocNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const patterns = [
    /\b(?:password|passcode|api[_-]?key|secret|bearer|token)\b\s*[:=]\s*\S+/gi,
    /\b\d{3}[-\s]\d{2}[-\s]\d{4}\b/g,
    /\b\d{2}-\d{7}\b/g,
    /\b(?:\d{4}[ -]){3}\d{4}\b/g,
    /\b(?:account|acct|routing)(?:\s+(?:number|no\.?))?\s*[:#-]?\s*\d[\d-]{7,}\b/gi,
    /\b(?:\d[- ]?){8,}\d\b/g,
    /\b\d{8,}\b/g,
  ];
  let text = raw;
  for (const pattern of patterns) text = text.replace(pattern, REDACTED_NOTE);
  return text.replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, DOC_NOTE_MAX);
}

/** RFC-style CSV cell. Formula prefixes are neutralized, then commas, quotes, and line breaks are quoted. */
export function escapeCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function emptyLedger(): ScheduleELedger {
  return { version: 1, items: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function itemKey(item: Pick<StoredItem, 'taxYear' | 'house' | 'category'>): string {
  return `${item.taxYear}:${item.house}:${item.category}`;
}

function sortItems(items: readonly StoredItem[]): StoredItem[] {
  const houseOrder = new Map(SCHEDULE_E_HOUSES.map((house, index) => [house, index]));
  const categoryOrder = new Map(SCHEDULE_E_CATEGORIES.map((category, index) => [category, index]));
  return [...items].sort((a, b) => {
    if (a.taxYear !== b.taxYear) return a.taxYear - b.taxYear;
    const houseDelta = (houseOrder.get(a.house) ?? 0) - (houseOrder.get(b.house) ?? 0);
    if (houseDelta !== 0) return houseDelta;
    return (categoryOrder.get(a.category) ?? 0) - (categoryOrder.get(b.category) ?? 0);
  });
}

function dedupe(items: readonly StoredItem[]): StoredItem[] {
  const map = new Map<string, StoredItem>();
  for (const item of items) map.set(itemKey(item), item);
  return sortItems([...map.values()]);
}

function normalizeItems(items: readonly StoredItem[], scrubNotes: boolean, dropDefaults: boolean): StoredItem[] {
  const next: StoredItem[] = [];
  for (const item of items) {
    if (!isScheduleEHouse(item.house) || !isScheduleECategory(item.category) || !isItemStatus(item.status)) continue;
    const taxYear = acceptYear(item.taxYear);
    if (taxYear == null) continue;
    if (!categoriesForHouse(item.house).includes(item.category)) continue;
    const note = scrubNotes ? scrubDocNote(item.note) : typeof item.note === 'string' ? item.note.slice(0, 500) : '';
    if (dropDefaults && item.status === 'missing' && note === '') continue;
    next.push({ taxYear, house: item.house, category: item.category, status: item.status, note });
  }
  return next;
}

export function recordItem(
  ledger: ScheduleELedger,
  input: {
    taxYear: number;
    house: ScheduleEHouseId;
    category: ScheduleECategory;
    status: ItemStatus;
    note?: string;
  },
  opts?: { hideLindon?: boolean },
): ScheduleELedger {
  const taxYear = acceptYear(input.taxYear);
  if (taxYear == null) return ledger;
  if (!isScheduleEHouse(input.house) || !isScheduleECategory(input.category) || !isItemStatus(input.status)) return ledger;
  if (!categoriesForHouse(input.house).includes(input.category)) return ledger;
  if (opts?.hideLindon === true && input.house === 'lindon') return ledger;

  const note = scrubDocNote(input.note ?? '');
  const kept = ledger.items.filter((item) => itemKey(item) !== `${taxYear}:${input.house}:${input.category}`);
  const items =
    input.status === 'missing' && note === ''
      ? kept
      : [...kept, { taxYear, house: input.house, category: input.category, status: input.status, note }];
  return { version: 1, items: dedupe(items) };
}

function houseChecklist(house: ScheduleEHouseId, index: ReadonlyMap<string, StoredItem>): HouseChecklist {
  const items = categoriesForHouse(house).map((category) => {
    const stored = index.get(`${house}:${category}`);
    const status = stored?.status ?? 'missing';
    const note = scrubDocNote(stored?.note ?? '');
    return {
      house,
      category,
      label: CATEGORY_LABEL[category],
      detail: categoryDetail(category, house),
      status,
      note,
      complete: isCompleteStatus(status),
    };
  });
  const complete = items.filter((item) => item.complete).length;
  return {
    house,
    label: HOUSE_LABEL[house],
    ownership: ownershipLine(house),
    items,
    total: items.length,
    complete,
    percent: completionPercent(complete, items.length),
    missing: items.filter((item) => item.status === 'missing'),
    readyCount: items.filter((item) => item.status === 'ready').length,
    inProgressCount: items.filter((item) => item.status === 'in_progress').length,
    notApplicableCount: items.filter((item) => item.status === 'not_applicable').length,
  };
}

export function buildYearChecklist(
  ledger: ScheduleELedger,
  taxYear: number,
  opts?: { hideLindon?: boolean },
): YearChecklist {
  const year = resolveTaxYear(taxYear);
  const hideLindon = opts?.hideLindon === true;
  const index = new Map<string, StoredItem>();
  for (const item of ledger.items) {
    if (item.taxYear !== year) continue;
    if (hideLindon && item.house === 'lindon') continue;
    if (!categoriesForHouse(item.house).includes(item.category)) continue;
    index.set(`${item.house}:${item.category}`, item);
  }
  const houses = visibleHouses(hideLindon).map((house) => houseChecklist(house, index));
  const total = houses.reduce((sum, house) => sum + house.total, 0);
  const complete = houses.reduce((sum, house) => sum + house.complete, 0);
  return {
    taxYear: year,
    hideLindon,
    houses,
    total,
    complete,
    percent: completionPercent(complete, total),
    missing: houses.flatMap((house) => house.missing),
    disclaimer: CHECKLIST_DISCLAIMER,
  };
}

function completionClause(percent: number, complete: number, total: number): string {
  return `${percent}% (${complete} of ${total} complete)`;
}

export function cpaPacketChecklist(ledger: ScheduleELedger, taxYear: number, opts?: { hideLindon?: boolean }): string {
  const packet = buildYearChecklist(ledger, taxYear, opts);
  const lines = [
    CHECKLIST_TITLE,
    'Utah Mountain Luxury',
    `Tax year ${packet.taxYear}`,
    '',
    packet.disclaimer,
    '',
    `Overall completion: ${completionClause(packet.percent, packet.complete, packet.total)}`,
    '',
  ];
  for (const house of packet.houses) {
    lines.push(house.label);
    lines.push(`Ownership: ${house.ownership}`);
    lines.push(`Completion: ${completionClause(house.percent, house.complete, house.total)}`);
    for (const item of house.items) {
      const location = item.note ? ` — ${item.note}` : '';
      lines.push(`- ${item.label}: ${STATUS_LABEL[item.status]}${location}`);
    }
    lines.push('');
  }
  lines.push('Missing documents');
  if (packet.missing.length === 0) {
    lines.push('- None');
  } else {
    for (const item of packet.missing) {
      lines.push(`- ${HOUSE_LABEL[item.house]} — ${item.label}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export function cpaPacketCsv(ledger: ScheduleELedger, taxYear: number, opts?: { hideLindon?: boolean }): string {
  const packet = buildYearChecklist(ledger, taxYear, opts);
  const header = ['tax_year', 'house', 'house_label', 'ownership', 'category', 'category_label', 'status', 'doc_location'];
  const lines = [header.join(',')];
  for (const house of packet.houses) {
    for (const item of house.items) {
      const row = [
        String(packet.taxYear),
        house.house,
        house.label,
        house.ownership,
        item.category,
        item.label,
        item.status,
        item.note,
      ];
      lines.push(row.map(escapeCsvCell).join(','));
    }
  }
  return lines.join('\n');
}

function parseItem(value: unknown): StoredItem | null {
  if (!isRecord(value)) return null;
  const taxYear = acceptYear(value.taxYear);
  if (taxYear == null || !isScheduleEHouse(value.house) || !isScheduleECategory(value.category)) return null;
  if (!isItemStatus(value.status) || !categoriesForHouse(value.house).includes(value.category)) return null;
  const note = typeof value.note === 'string' ? value.note.slice(0, 500) : '';
  return { taxYear, house: value.house, category: value.category, status: value.status, note };
}

function parseLedger(raw: string | null): ScheduleELedger | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.items)) return null;
  const items: StoredItem[] = [];
  for (const entry of parsed.items) {
    const item = parseItem(entry);
    if (item) items.push(item);
  }
  return { version: 1, items: dedupe(items) };
}

export function loadLedger(store: KeyValueStore, opts?: { hideLindon?: boolean }): ScheduleELedger {
  try {
    const parsed = parseLedger(store.getItem(SCHEDULE_E_STORAGE_KEY));
    if (!parsed) return emptyLedger();
    const hideLindon = opts?.hideLindon === true;
    const items = normalizeItems(
      parsed.items.filter((item) => !(hideLindon && item.house === 'lindon')),
      true,
      false,
    );
    return { version: 1, items: dedupe(items) };
  } catch {
    return emptyLedger();
  }
}

/**
 * Partner saves (`hideLindon`) write Ranch and River only, then put the previous Lindon
 * rows back unchanged. Unreadable storage is left alone so a partner session cannot wipe it.
 */
export function saveLedger(store: KeyValueStore, ledger: ScheduleELedger, opts?: { hideLindon?: boolean }): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const visible = normalizeItems(ledger.items, true, true).filter((item) => !(hideLindon && item.house === 'lindon'));
    let items = visible;
    if (hideLindon) {
      const raw = store.getItem(SCHEDULE_E_STORAGE_KEY);
      if (typeof raw === 'string' && raw.trim() !== '') {
        const previous = parseLedger(raw);
        if (!previous) return;
        items = [...visible, ...previous.items.filter((item) => item.house === 'lindon')];
      }
    }
    store.setItem(SCHEDULE_E_STORAGE_KEY, JSON.stringify({ version: 1, items: dedupe(items) }));
  } catch {
    /* This visit still shows the checklist when storage is blocked. */
  }
}
