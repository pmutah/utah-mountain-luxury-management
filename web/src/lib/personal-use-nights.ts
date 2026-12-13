/**
 * Owner personal-use night counter and IRC §280A reference tracker.
 *
 * Fair-market rental nights come only from confirmed reservations. Owner,
 * below-market family, maintenance, and charity blocks are logged here and
 * start empty. Check-in is inclusive and check-out is exclusive, in UTC,
 * matching booking pace. Overlapping nights count once inside each bucket.
 *
 * `hideLindon` removes Lindon House from the desk, the counts, and every
 * export. A partner save leaves Lindon blocks already in
 * `uml-personal-use-nights-v1` untouched. Unreadable storage is left alone.
 *
 * This desk counts nights. It does not price stays or give tax advice.
 */
import type { Reservation } from './api';
import { isConfirmedPacingStay } from './booking-pacing';
import { addDays, denverToday, isRealDay } from './market/dates';

export const PERSONAL_USE_STORAGE_KEY = 'uml-personal-use-nights-v1';
export const PERSONAL_USE_VERSION = 1;
export const PERSONAL_USE_DISCLAIMER =
  'Confirm IRC §280A personal-use and maintenance-day classifications with your CPA before filing Schedule E; this desk tracks night counts only and is not tax or legal advice.';

export const PERSONAL_USE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PersonalUseHouseId = (typeof PERSONAL_USE_HOUSES)[number];
export type PersonalUseHouseFilter = 'all' | PersonalUseHouseId;

export const OWNER_BLOCK_KINDS = [
  'owner_personal',
  'family_discounted',
  'maintenance_full_day',
  'charity_or_promo',
] as const;
export type OwnerBlockKind = (typeof OWNER_BLOCK_KINDS)[number];

export const PERSONAL_USE_STATUSES = [
  'zero_personal',
  'within_safe_harbor',
  'approaching_limit',
  'over_threshold',
] as const;
export type PersonalUseStatus = (typeof PERSONAL_USE_STATUSES)[number];

export const HOUSE_LABEL: Record<PersonalUseHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_SHORT: Record<PersonalUseHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const KIND_LABEL: Record<OwnerBlockKind, string> = {
  owner_personal: 'Owner personal',
  family_discounted: 'Family or friends below fair market',
  maintenance_full_day: 'Full-day maintenance',
  charity_or_promo: 'Charity or promo',
};

export const STATUS_LABEL: Record<PersonalUseStatus, string> = {
  zero_personal: 'No personal use',
  within_safe_harbor: 'Within reference line',
  approaching_limit: 'Approaching reference line',
  over_threshold: 'Over reference line',
};

const HOUSE_RANK: Record<PersonalUseHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const PERSONAL_KINDS: readonly OwnerBlockKind[] = ['owner_personal', 'family_discounted'];
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;
const MAX_BLOCKS = 240;
const NOTE_LIMIT = 280;
const MAX_YEAR_NIGHTS = 366;

const CSV_HEADER = [
  'section',
  'house',
  'house_label',
  'year',
  'kind',
  'check_in',
  'check_out',
  'nights_in_year',
  'fair_market_rental_nights',
  'personal_use_nights',
  'maintenance_nights',
  'charity_or_promo_nights',
  'threshold_nights',
  'remaining_before_threshold',
  'status',
  'note',
  'disclaimer',
] as const;

export type OwnerStayBlock = {
  id: string;
  house: PersonalUseHouseId;
  kind: OwnerBlockKind;
  checkIn: string;
  checkOut: string;
  note: string;
};

export type PersonalUseState = {
  version: 1;
  blocks: OwnerStayBlock[];
};

export type YearSafeHarbor = {
  house: PersonalUseHouseId;
  houseLabel: string;
  shortLabel: string;
  year: number;
  fairMarketRentalNights: number;
  personalUseNights: number;
  maintenanceNights: number;
  charityNights: number;
  thresholdNights: number;
  remainingBeforeThreshold: number;
  status: PersonalUseStatus;
};

export type PersonalUseBlockRow = OwnerStayBlock & { nightsInYear: number };

export type PersonalUseQuery = {
  reservations?: readonly Reservation[] | null;
  blocks?: readonly OwnerStayBlock[] | null;
  year?: number;
  hideLindon?: boolean;
  todayIso?: string;
  house?: PersonalUseHouseFilter;
};

export type PersonalUseView = {
  year: number;
  hideLindon: boolean;
  house: PersonalUseHouseFilter;
  houses: PersonalUseHouseId[];
  cards: YearSafeHarbor[];
  rows: PersonalUseBlockRow[];
};

export type OwnerBlockDraft = {
  house?: string;
  kind?: string;
  checkIn?: string;
  checkOut?: string;
  note?: string;
};

export type PersonalUseRefusal = 'hidden' | 'house' | 'kind' | 'date' | 'full' | 'missing';

export type PersonalUseWriteResult =
  | { ok: true; state: PersonalUseState; block: OwnerStayBlock }
  | { ok: false; state: PersonalUseState; reason: PersonalUseRefusal };

export type PersonalUseStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function visiblePersonalUseHouses(hideLindon = false): PersonalUseHouseId[] {
  if (!hideLindon) return [...PERSONAL_USE_HOUSES];
  return PERSONAL_USE_HOUSES.filter((house) => house !== 'lindon');
}

/** Blank status is confirmed. Cancelled, blocked, declined, and open requests stay out. */
export function isConfirmedPersonalUseStay(status: string | undefined | null): boolean {
  return isConfirmedPacingStay(status);
}

export function personalUseHouseId(propertyId: string | null | undefined): PersonalUseHouseId | null {
  if (typeof propertyId !== 'string') return null;
  const id = propertyId.trim().toLowerCase();
  if (id === 'lindon' || id.startsWith('lindon:') || id.startsWith('lindon-')) return 'lindon';
  if (id === 'ranch' || id.startsWith('ranch:') || id.startsWith('ranch-')) return 'ranch';
  if (id === 'river' || id.startsWith('river:') || id.startsWith('river-')) return 'river';
  return null;
}

export function isOwnerBlockKind(value: unknown): value is OwnerBlockKind {
  return typeof value === 'string' && (OWNER_BLOCK_KINDS as readonly string[]).includes(value);
}

export function emptyPersonalUse(): PersonalUseState {
  return { version: PERSONAL_USE_VERSION, blocks: [] };
}

export function resolvePersonalUseYear(todayIso?: string, year?: number): number {
  if (typeof year === 'number' && Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR) return year;
  if (typeof todayIso === 'string' && isRealDay(todayIso)) {
    const fromDay = Number(todayIso.slice(0, 4));
    if (fromDay >= MIN_YEAR && fromDay <= MAX_YEAR) return fromDay;
  }
  const today = denverToday();
  const fromToday = Number(today.slice(0, 4));
  if (Number.isInteger(fromToday) && fromToday >= MIN_YEAR && fromToday <= MAX_YEAR) return fromToday;
  return new Date().getUTCFullYear();
}

/**
 * Nights occupied in `year`, clamped to January 1 through December 31 UTC.
 * Check-in counts. Check-out does not. A stay that crosses New Year is split.
 */
export function nightsInCalendarYear(checkIn: string, checkOut: string, year: number): string[] {
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) return [];
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return [];
  const yearStart = `${String(year).padStart(4, '0')}-01-01`;
  const nextYear = `${String(year + 1).padStart(4, '0')}-01-01`;
  const from = checkIn > yearStart ? checkIn : yearStart;
  const to = checkOut < nextYear ? checkOut : nextYear;
  if (to <= from) return [];
  const nights: string[] = [];
  let cursor = from;
  while (cursor < to && nights.length < MAX_YEAR_NIGHTS) {
    nights.push(cursor);
    const next = addDays(cursor, 1);
    if (next <= cursor) break;
    cursor = next;
  }
  return nights;
}

export function thresholdNightsFor(fairMarketRentalNights: number): number {
  const rental = Number.isFinite(fairMarketRentalNights) && fairMarketRentalNights > 0 ? Math.floor(fairMarketRentalNights) : 0;
  return Math.max(14, Math.floor(rental * 0.1));
}

export function personalUseStatus(personalUseNights: number, thresholdNights: number): PersonalUseStatus {
  const personal = Number.isFinite(personalUseNights) ? Math.max(0, Math.floor(personalUseNights)) : 0;
  const threshold = Number.isFinite(thresholdNights) ? Math.max(0, Math.floor(thresholdNights)) : 14;
  if (personal === 0) return 'zero_personal';
  if (personal <= threshold - 3) return 'within_safe_harbor';
  if (personal <= threshold) return 'approaching_limit';
  return 'over_threshold';
}

export function personalUseRefusalMessage(reason: PersonalUseRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'That house is not on this desk.';
    case 'house':
      return 'Choose a house on this desk.';
    case 'kind':
      return 'Choose a stay classification.';
    case 'date':
      return 'Check-out must be a real day after check-in, written as YYYY-MM-DD.';
    case 'full':
      return 'The night log is full. Delete a block before adding another.';
    case 'missing':
      return 'That block is not on this desk.';
    default: {
      const unreachable: never = reason;
      return unreachable;
    }
  }
}

/** Strip SSNs, bank and card numbers, phones, emails, prices, door codes, Wi-Fi passwords, and booking-push copy. */
export function scrubBlockNote(value: unknown): string {
  if (typeof value !== 'string') return '';
  let next = value.replace(/[\u200B-\u200D\uFEFF]/g, ' ');
  for (let pass = 0; pass < 4; pass += 1) {
    const before = next;
    for (const pattern of secretPatterns()) next = next.replace(pattern, ' ');
    if (next === before) break;
  }
  const tidy = tidyNote(next);
  if (noteStillSecret(tidy)) return '';
  return tidy;
}

export function computeYearSafeHarbor(
  house: PersonalUseHouseId,
  year: number,
  reservations: readonly Reservation[] | null | undefined,
  blocks: readonly OwnerStayBlock[] | null | undefined,
): YearSafeHarbor {
  const trackedYear = Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR ? year : resolvePersonalUseYear(undefined, undefined);
  const safeHouse = isPersonalUseHouse(house) ? house : 'river';
  const rental = countRentalNights(safeHouse, trackedYear, reservations);
  const stored = sanitizeBlocks(blocks);
  const personal = countBlockNights(stored, safeHouse, trackedYear, PERSONAL_KINDS);
  const maintenance = countBlockNights(stored, safeHouse, trackedYear, ['maintenance_full_day']);
  const charity = countBlockNights(stored, safeHouse, trackedYear, ['charity_or_promo']);
  const thresholdNights = thresholdNightsFor(rental);
  const status = personalUseStatus(personal, thresholdNights);
  return {
    house: safeHouse,
    houseLabel: HOUSE_LABEL[safeHouse],
    shortLabel: HOUSE_SHORT[safeHouse],
    year: trackedYear,
    fairMarketRentalNights: rental,
    personalUseNights: personal,
    maintenanceNights: maintenance,
    charityNights: charity,
    thresholdNights,
    remainingBeforeThreshold: Math.max(0, thresholdNights - personal),
    status,
  };
}

export function buildPersonalUseView(query: PersonalUseQuery = {}): PersonalUseView {
  const hideLindon = query.hideLindon === true;
  const year = resolvePersonalUseYear(query.todayIso, query.year);
  const scope = housesInScope(hideLindon, query.house);
  const reservations = Array.isArray(query.reservations) ? query.reservations : [];
  const blocks = sanitizeBlocks(query.blocks);
  const allowed = new Set(scope.houses);
  const cards = scope.houses.map((house) => computeYearSafeHarbor(house, year, reservations, blocks));
  const rows = blocks
    .filter((block) => allowed.has(block.house))
    .map((block) => ({ ...block, nightsInYear: nightsInCalendarYear(block.checkIn, block.checkOut, year).length }))
    .filter((block) => block.nightsInYear > 0);
  return { year, hideLindon, house: scope.house, houses: scope.houses, cards, rows };
}

export function addOwnerBlock(
  state: PersonalUseState | null | undefined,
  draft: OwnerBlockDraft,
  opts?: { hideLindon?: boolean },
): PersonalUseWriteResult {
  const original = asState(state);
  if (opts?.hideLindon === true && draft.house === 'lindon') {
    return { ok: false, state: original, reason: 'hidden' };
  }
  const house = personalUseHouseId(draft.house);
  if (!house) return { ok: false, state: original, reason: 'house' };
  if (opts?.hideLindon === true && house === 'lindon') {
    return { ok: false, state: original, reason: 'hidden' };
  }
  if (!isOwnerBlockKind(draft.kind)) return { ok: false, state: original, reason: 'kind' };
  const checkIn = typeof draft.checkIn === 'string' ? draft.checkIn.trim() : '';
  const checkOut = typeof draft.checkOut === 'string' ? draft.checkOut.trim() : '';
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) {
    return { ok: false, state: original, reason: 'date' };
  }
  const base = sanitizeState(state);
  if (base.blocks.length >= MAX_BLOCKS) return { ok: false, state: original, reason: 'full' };
  const block: OwnerStayBlock = {
    id: freshId(base.blocks),
    house,
    kind: draft.kind,
    checkIn,
    checkOut,
    note: scrubBlockNote(draft.note),
  };
  const blocks = [...base.blocks, block].sort(compareBlocks);
  return { ok: true, state: projectState({ version: PERSONAL_USE_VERSION, blocks }, opts), block };
}

export function deleteOwnerBlock(
  state: PersonalUseState | null | undefined,
  id: string,
  opts?: { hideLindon?: boolean },
): PersonalUseWriteResult {
  const original = asState(state);
  const target = original.blocks.find((block) => block.id === id);
  if (!target) return { ok: false, state: original, reason: 'missing' };
  if (opts?.hideLindon === true && target.house === 'lindon') {
    return { ok: false, state: original, reason: 'hidden' };
  }
  const blocks = sanitizeState(state).blocks.filter((block) => block.id !== id);
  return { ok: true, state: projectState({ version: PERSONAL_USE_VERSION, blocks }, opts), block: target };
}

export function resetVisibleBlocks(state: PersonalUseState | null | undefined, opts?: { hideLindon?: boolean }): PersonalUseState {
  const current = sanitizeState(state);
  if (opts?.hideLindon === true) {
    return { version: PERSONAL_USE_VERSION, blocks: current.blocks.filter((block) => block.house === 'lindon') };
  }
  return emptyPersonalUse();
}

export function loadPersonalUse(store: PersonalUseStorage, opts?: { hideLindon?: boolean }): PersonalUseState {
  try {
    const raw = store.getItem(PERSONAL_USE_STORAGE_KEY);
    const parsed = parseStored(raw);
    return projectState(parsed ?? emptyPersonalUse(), opts);
  } catch {
    return emptyPersonalUse();
  }
}

/**
 * Partner saves write the visible houses, then put stored Lindon blocks back unchanged.
 * Unreadable storage is left alone so that session cannot wipe it.
 */
export function savePersonalUse(
  store: PersonalUseStorage,
  state: PersonalUseState | null | undefined,
  opts?: { hideLindon?: boolean },
): void {
  try {
    if (storedIsUnreadable(store)) return;
    const hideLindon = opts?.hideLindon === true;
    const visible = sanitizeBlocks(state?.blocks).filter((block) => !(hideLindon && block.house === 'lindon'));
    let blocks: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(PERSONAL_USE_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonBlocks(raw);
        if (!kept) return;
        blocks = [...separateIds(visible, kept), ...kept];
      }
    }
    store.setItem(PERSONAL_USE_STORAGE_KEY, JSON.stringify({ version: PERSONAL_USE_VERSION, blocks }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

export function formatPersonalUseSummaryText(query: PersonalUseQuery = {}): string {
  const view = buildPersonalUseView(query);
  const lines: string[] = [
    'ANNUAL CPA NIGHT-COUNT SUMMARY',
    PERSONAL_USE_DISCLAIMER,
    '',
    `Calendar year ${view.year}`,
  ];
  lines.push(view.houses.length > 0 ? `Houses: ${view.houses.map((id) => HOUSE_LABEL[id]).join(', ')}` : 'Houses: none in this view.');
  lines.push('');
  if (view.cards.length === 0) {
    lines.push('No houses are in this view.');
    lines.push('');
  }
  for (const card of view.cards) {
    lines.push(card.houseLabel);
    lines.push(`  Fair-market rental nights: ${card.fairMarketRentalNights}`);
    lines.push(`  Personal-use nights: ${card.personalUseNights}`);
    lines.push(`  Maintenance-only nights: ${card.maintenanceNights}`);
    lines.push(`  Charity or promo nights: ${card.charityNights}`);
    lines.push(`  IRC §280A reference threshold (greater of 14 or 10% of fair-market rental nights): ${card.thresholdNights}`);
    lines.push(`  Remaining margin: ${card.remainingBeforeThreshold}`);
    lines.push(`  Status: ${STATUS_LABEL[card.status]}`);
    lines.push('');
  }
  lines.push(`Stay blocks overlapping ${view.year}`);
  if (view.rows.length === 0) {
    lines.push('  None logged.');
  } else {
    for (const row of view.rows) {
      const note = row.note ? ` — ${row.note}` : '';
      lines.push(
        `  ${HOUSE_SHORT[row.house]} · ${KIND_LABEL[row.kind]} · ${row.checkIn} to ${row.checkOut} · ${row.nightsInYear} nights${note}`,
      );
    }
  }
  lines.push('');
  lines.push(
    'Maintenance-only nights are tracked separately from personal-use nights. A CPA must verify that repair or maintenance was the primary purpose of each full day before those nights are treated as excluded under IRC §280A.',
  );
  lines.push(PERSONAL_USE_DISCLAIMER);
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapePersonalUseCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replaceAll('"', '""')}"`;
  return cell;
}

export function exportPersonalUseCsv(query: PersonalUseQuery = {}): string {
  const view = buildPersonalUseView(query);
  const lines = [CSV_HEADER.join(',')];
  const cardsByHouse = new Map(view.cards.map((card) => [card.house, card]));
  if (view.cards.length === 0 && view.rows.length === 0) {
    lines.push(csvRow(['note', '', '', String(view.year), '', '', '', '', '', '', '', '', '', '', '', '', PERSONAL_USE_DISCLAIMER]));
  }
  for (const card of view.cards) {
    lines.push(
      csvRow([
        'safe_harbor',
        card.house,
        card.houseLabel,
        String(card.year),
        '',
        '',
        '',
        '',
        String(card.fairMarketRentalNights),
        String(card.personalUseNights),
        String(card.maintenanceNights),
        String(card.charityNights),
        String(card.thresholdNights),
        String(card.remainingBeforeThreshold),
        card.status,
        '',
        PERSONAL_USE_DISCLAIMER,
      ]),
    );
  }
  for (const row of view.rows) {
    const card = cardsByHouse.get(row.house);
    lines.push(
      csvRow([
        'block',
        row.house,
        HOUSE_LABEL[row.house],
        String(view.year),
        row.kind,
        row.checkIn,
        row.checkOut,
        String(row.nightsInYear),
        card ? String(card.fairMarketRentalNights) : '',
        card ? String(card.personalUseNights) : '',
        card ? String(card.maintenanceNights) : '',
        card ? String(card.charityNights) : '',
        card ? String(card.thresholdNights) : '',
        card ? String(card.remainingBeforeThreshold) : '',
        card ? card.status : '',
        row.note,
        PERSONAL_USE_DISCLAIMER,
      ]),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function exportPersonalUseJson(query: PersonalUseQuery = {}): string {
  const view = buildPersonalUseView(query);
  return `${JSON.stringify(
    {
      version: PERSONAL_USE_VERSION,
      year: view.year,
      disclaimer: PERSONAL_USE_DISCLAIMER,
      houses: view.houses,
      cards: view.cards,
      blocks: view.rows,
    },
    null,
    2,
  )}\n`;
}

function housesInScope(
  hideLindon: boolean,
  house: PersonalUseHouseFilter | undefined,
): { house: PersonalUseHouseFilter; houses: PersonalUseHouseId[] } {
  const visible = visiblePersonalUseHouses(hideLindon);
  if (hideLindon && house === 'lindon') return { house: 'all', houses: [] };
  if (house && house !== 'all' && (visible as readonly string[]).includes(house)) {
    return { house, houses: [house] };
  }
  return { house: 'all', houses: visible };
}

function countRentalNights(
  house: PersonalUseHouseId,
  year: number,
  reservations: readonly Reservation[] | null | undefined,
): number {
  const nights = new Set<string>();
  const rows = Array.isArray(reservations) ? reservations : [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    if (personalUseHouseId(row.propertyId) !== house) continue;
    if (!isConfirmedPersonalUseStay(row.status)) continue;
    if (typeof row.checkIn !== 'string' || typeof row.checkOut !== 'string') continue;
    for (const night of nightsInCalendarYear(row.checkIn, row.checkOut, year)) nights.add(night);
  }
  return nights.size;
}

function countBlockNights(
  blocks: readonly OwnerStayBlock[],
  house: PersonalUseHouseId,
  year: number,
  kinds: readonly OwnerBlockKind[],
): number {
  const allowed = new Set(kinds);
  const nights = new Set<string>();
  for (const block of blocks) {
    if (block.house !== house || !allowed.has(block.kind)) continue;
    for (const night of nightsInCalendarYear(block.checkIn, block.checkOut, year)) nights.add(night);
  }
  return nights.size;
}

function projectState(state: PersonalUseState, opts?: { hideLindon?: boolean }): PersonalUseState {
  const blocks = sanitizeBlocks(state.blocks).filter((block) => !(opts?.hideLindon === true && block.house === 'lindon'));
  return { version: PERSONAL_USE_VERSION, blocks };
}

function asState(state: PersonalUseState | null | undefined): PersonalUseState {
  if (!state || !Array.isArray(state.blocks)) return emptyPersonalUse();
  return { version: PERSONAL_USE_VERSION, blocks: state.blocks.slice() };
}

function sanitizeState(state: PersonalUseState | null | undefined): PersonalUseState {
  return { version: PERSONAL_USE_VERSION, blocks: sanitizeBlocks(state?.blocks) };
}

function sanitizeBlocks(blocks: readonly OwnerStayBlock[] | null | undefined): OwnerStayBlock[] {
  if (!Array.isArray(blocks)) return [];
  const kept: OwnerStayBlock[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < blocks.length; index += 1) {
    const block = sanitizeBlock(blocks[index], index);
    if (!block || seen.has(block.id)) continue;
    seen.add(block.id);
    kept.push(block);
  }
  kept.sort(compareBlocks);
  return kept;
}

function sanitizeBlock(value: unknown, index: number): OwnerStayBlock | null {
  if (!isRecord(value)) return null;
  const house = personalUseHouseId(typeof value.house === 'string' ? value.house : null);
  if (!house || !isOwnerBlockKind(value.kind)) return null;
  if (typeof value.checkIn !== 'string' || typeof value.checkOut !== 'string') return null;
  const checkIn = value.checkIn.trim();
  const checkOut = value.checkOut.trim();
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return null;
  return {
    id: blockId(value.id, `row-${index + 1}`),
    house,
    kind: value.kind,
    checkIn,
    checkOut,
    note: scrubBlockNote(value.note),
  };
}

function blockId(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const id = value.trim();
  if (/^[A-Za-z0-9:_-]{1,80}$/.test(id)) return id;
  return fallback;
}

function compareBlocks(a: OwnerStayBlock, b: OwnerStayBlock): number {
  const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
  if (house !== 0) return house;
  if (a.checkIn !== b.checkIn) return a.checkIn < b.checkIn ? -1 : 1;
  if (a.checkOut !== b.checkOut) return a.checkOut < b.checkOut ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

function freshId(blocks: readonly { id: string }[]): string {
  const taken = new Set(blocks.map((block) => block.id));
  let id = '';
  do {
    const uuid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Math.random().toString(36).slice(2, 12);
    id = `pu-${uuid}`;
  } while (taken.has(id));
  return id;
}

function isPersonalUseHouse(value: unknown): value is PersonalUseHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function secretPatterns(): RegExp[] {
  return [
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
    /(?:\+?1[-.\s]*)?\(?\d{3}\)?[-.\s)]*\d{3}[-.\s]*\d{4}\b/g,
    /\b\d{3}-\d{2}-\d{4}\b/g,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b(?:bank\s+)?(?:account|acct)\s*(?:number|no\.?|#|:)?\s*\d{6,17}\b/gi,
    /\b(?:routing|aba|rtn)\s*(?:number|no\.?|#|:)?\s*\d{9}\b/gi,
    /\b\d{4}(?:[ -]\d{4}){2,3}\b/g,
    /\b\d{13,19}\b/g,
    /\b(?:wi-?fi|wifi|wireless)\s*(?:network\s+)?(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:door|lock|gate|entry|lockbox|garage|access|keypad|alarm)\s*(?:codes?|pins?|combinations?|combos?)\s*(?:is|of|:|=|was)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9#*]{1,32}/gi,
    /\b(?:book\s+now|instantly\s+book|pay\s+now|we will charge)\b/gi,
  ];
}

function noteStillSecret(text: string): boolean {
  return secretPatterns().some((pattern) => pattern.test(text));
}

function tidyNote(text: string): string {
  const flat = text
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[,\s.;:]+/, '')
    .replace(/[,\s.;:]+$/, '')
    .trim();
  if (!/[A-Za-z0-9]/.test(flat)) return '';
  return flat.slice(0, NOTE_LIMIT).trim();
}

function csvRow(cells: readonly string[]): string {
  return cells.map((cell) => escapePersonalUseCsvCell(cell)).join(',');
}

function parseStored(raw: string | null): PersonalUseState | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== PERSONAL_USE_VERSION || !Array.isArray(parsed.blocks)) return null;
    return { version: PERSONAL_USE_VERSION, blocks: sanitizeBlocks(parsed.blocks as OwnerStayBlock[]) };
  } catch {
    return null;
  }
}

function rawLindonBlocks(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== PERSONAL_USE_VERSION || !Array.isArray(parsed.blocks)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.blocks) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

function storedIsUnreadable(store: PersonalUseStorage): boolean {
  try {
    const raw = store.getItem(PERSONAL_USE_STORAGE_KEY);
    if (typeof raw !== 'string' || raw.trim() === '') return false;
    return parseStored(raw) == null;
  } catch {
    return true;
  }
}

function separateIds(visible: readonly OwnerStayBlock[], hidden: readonly Record<string, unknown>[]): OwnerStayBlock[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    if (typeof row.id === 'string' && row.id) taken.add(row.id);
  }
  return visible.map((block) => {
    if (!taken.has(block.id)) {
      taken.add(block.id);
      return block;
    }
    let n = 2;
    let next = `${block.id}-${n}`;
    while (taken.has(next)) {
      n += 1;
      next = `${block.id}-${n}`;
    }
    taken.add(next);
    return { ...block, id: next };
  });
}
