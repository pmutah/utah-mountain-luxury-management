/**
 * Owner gap-night recovery.
 *
 * Confirmed stays follow booking pace: a blank status counts, and cancelled,
 * declined, blocked, and open-request rows stay out. Orphan windows are the
 * unoccupied nights strictly between adjacent stays after overlaps are merged.
 * Only windows of 1 to 4 nights are recovered. Wider openings and same-day
 * turnovers are left alone.
 *
 * Dates are UTC calendar days. A gap is in view when it still has a night on
 * or after today and, unless the horizon is all, it starts inside that many
 * days. This module does not invent rates, occupancy, or revenue.
 *
 * `hideLindon` drops Lindon from gaps, counts, the brief, and the CSV. Saves
 * under `uml-orphan-nights-v1` keep any Lindon decisions already stored.
 */
import type { Reservation } from './api';
import { isConfirmedPacingStay, utcDaySpan } from './booking-pacing';
import { addDays, denverToday, isRealDay, weekdayIndex } from './market/dates';

export const ORPHAN_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type OrphanHouseId = (typeof ORPHAN_HOUSES)[number];
export type OrphanHouseFilter = 'all' | OrphanHouseId;

export const ORPHAN_HORIZONS = [30, 60, 90, 180, 'all'] as const;
export type OrphanHorizon = (typeof ORPHAN_HORIZONS)[number];

export type OrphanLengthFilter = 'all' | '1' | '2' | '3-4';
export type OrphanStatusFilter = 'all' | 'open' | 'actioned';

export const ORPHAN_DECISION_STATUSES = [
  'open',
  'offered_extension',
  'min_stay_relaxed',
  'maintenance_hold',
  'filled',
  'skipped',
] as const;
export type OrphanDecisionStatus = (typeof ORPHAN_DECISION_STATUSES)[number];

export type OrphanGapShape = 'friday_saturday_gold' | 'sunday_monday_bridge' | 'midweek_pocket';
export type OrphanPlay = 'extend_adjacent_or_turnover' | 'relax_min_stay_or_extend' | 'targeted_short_stay';

export const ORPHAN_NIGHTS_STORAGE_KEY = 'uml-orphan-nights-v1';
export const ORPHAN_NOTE_LIMIT = 240;

export const ORPHAN_HOUSE_LABEL: Record<OrphanHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const ORPHAN_HOUSE_PILL: Record<OrphanHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const SHAPE_LABEL: Record<OrphanGapShape, string> = {
  friday_saturday_gold: 'Friday or Saturday',
  sunday_monday_bridge: 'Sunday or Monday',
  midweek_pocket: 'Midweek',
};

export const PLAY_LABEL: Record<OrphanPlay, string> = {
  extend_adjacent_or_turnover: 'Extend or house care',
  relax_min_stay_or_extend: 'Minimum-stay exception or extension',
  targeted_short_stay: 'Short-stay inquiry or extension',
};

export const ORPHAN_STATUS_LABEL: Record<OrphanDecisionStatus, string> = {
  open: 'Open',
  offered_extension: 'Offered extension',
  min_stay_relaxed: 'Minimum stay relaxed',
  maintenance_hold: 'Maintenance hold',
  filled: 'Filled',
  skipped: 'Skipped',
};

export const ORPHAN_CSV_HEADER = [
  'house',
  'start_iso',
  'end_iso',
  'gap_nights',
  'weekdays',
  'shape',
  'recommended_play',
  'previous_guest',
  'next_guest',
  'status',
  'note',
] as const;

const HOUSE_RANK: Record<OrphanHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const NIGHT_WORD: Record<1 | 2 | 3 | 4, string> = { 1: 'one', 2: 'two', 3: 'three', 4: 'four' };

const OUTPUT_LEAK =
  /door\s*codes?|wi-?fi|passwords?|@[a-z0-9.-]+\.[a-z]{2,}|\b\d{3}[-.\s)]*\d{3}[-.\s]*\d{4}\b|\$|\b(?:book\s+now|instantly\s+book|pay\s+now|we will charge)\b/i;

const DEPART_FALLBACK = [
  'Hello,',
  '',
  'An open night sits after your checkout. If you would like to stay longer, reply to your host and ask. This is an optional inquiry. It does not confirm an extra night.',
  '',
  'Utah Mountain Luxury',
].join('\n');

const ARRIVE_FALLBACK = [
  'Hello,',
  '',
  'An open night sits before your arrival. If you would like to arrive sooner, reply to your host and ask. This is an optional inquiry. It does not confirm an earlier arrival.',
  '',
  'Utah Mountain Luxury',
].join('\n');

const WITHHELD_BRIEF =
  'ORPHAN NIGHT RECOVERY BRIEF\nThis brief was withheld because it failed the privacy check.\n';

export type OrphanOutreachDrafts = {
  extendDepartureDraft: string;
  arriveEarlyDraft: string;
};

export type OrphanGap = {
  key: string;
  house: OrphanHouseId;
  houseLabel: string;
  startIso: string;
  endIso: string;
  gapNights: 1 | 2 | 3 | 4;
  nights: readonly string[];
  weekdayBadges: readonly string[];
  shape: OrphanGapShape;
  recommendedPlay: OrphanPlay;
  playLine: string;
  previousGuestLabel: string;
  nextGuestLabel: string;
  previousCheckIn: string;
  previousCheckOut: string;
  nextCheckIn: string;
  nextCheckOut: string;
  houseCare: string;
  outreachDrafts: OrphanOutreachDrafts;
  status: OrphanDecisionStatus;
  note: string;
};

export type OrphanHouseBreakdown = {
  house: OrphanHouseId;
  label: string;
  shortLabel: string;
  gaps: number;
  nights: number;
};

export type OrphanLengthBreakdown = {
  nights: 1 | 2 | 3 | 4;
  gaps: number;
};

export type OrphanSummary = {
  gaps: number;
  nights: number;
  openGaps: number;
  unbookedNights: number;
  weekendTouching: number;
  actioned: number;
  resolved: number;
  /** Null when the view has no gaps. Never a made-up average. */
  meanNights: number | null;
  byHouse: readonly OrphanHouseBreakdown[];
  byLength: readonly OrphanLengthBreakdown[];
};

export type OrphanDecision = {
  status: OrphanDecisionStatus;
  note: string;
};

export type OrphanDecisionMap = Record<string, OrphanDecision>;

export type OrphanDecisionState = {
  version: 1;
  decisions: OrphanDecisionMap;
};

export type OrphanDeskInput = {
  reservations?: readonly (Reservation | null)[] | null;
  hideLindon?: boolean;
  todayIso?: string;
  horizon?: OrphanHorizon;
  house?: OrphanHouseFilter;
  length?: OrphanLengthFilter;
  status?: OrphanStatusFilter;
  minNights?: number;
  maxNights?: number;
  decisions?: OrphanDecisionState;
};

export type OrphanEmptyReason = 'no_stays' | 'no_gaps';

export type OrphanDeskModel = {
  todayIso: string;
  horizon: OrphanHorizon;
  hideLindon: boolean;
  house: OrphanHouseFilter;
  length: OrphanLengthFilter;
  status: OrphanStatusFilter;
  houses: readonly OrphanHouseId[];
  confirmedStays: number;
  gaps: readonly OrphanGap[];
  summary: OrphanSummary;
  brief: string;
  csv: string;
  emptyReason: OrphanEmptyReason | null;
  emptyMessage: string | null;
};

type Stay = {
  house: OrphanHouseId;
  checkIn: string;
  checkOut: string;
  id: string;
  arriveLabel: string;
  departLabel: string;
};

type Block = {
  checkIn: string;
  checkOut: string;
  arriveLabel: string;
  departLabel: string;
};

type NightBounds = { min: number; max: number };

export function visibleOrphanHouses(hideLindon = false): OrphanHouseId[] {
  if (!hideLindon) return [...ORPHAN_HOUSES];
  return ORPHAN_HOUSES.filter((house) => house !== 'lindon');
}

/** Blank status is confirmed. The excluded set is booking pace, including open requests. */
export function isConfirmedOrphanStay(status: string | undefined | null): boolean {
  return isConfirmedPacingStay(status);
}

export function isOrphanStatus(value: unknown): value is OrphanDecisionStatus {
  return typeof value === 'string' && (ORPHAN_DECISION_STATUSES as readonly string[]).includes(value);
}

export function isActionedStatus(status: OrphanDecisionStatus): boolean {
  return status !== 'open';
}

/** Filled, skipped, and house-care holds are closed. An offer still in flight is not. */
export function isResolvedStatus(status: OrphanDecisionStatus): boolean {
  return status === 'filled' || status === 'skipped' || status === 'maintenance_hold';
}

export function orphanHouseId(propertyId: string | null | undefined): OrphanHouseId | null {
  if (typeof propertyId !== 'string') return null;
  const id = propertyId.trim().toLowerCase();
  if (id === 'lindon' || id.startsWith('lindon:') || id.startsWith('lindon-')) return 'lindon';
  if (id === 'ranch' || id.startsWith('ranch:') || id.startsWith('ranch-')) return 'ranch';
  if (id === 'river' || id.startsWith('river:') || id.startsWith('river-')) return 'river';
  return null;
}

export function orphanGapKey(house: OrphanHouseId, startIso: string, endIso: string): string {
  return `${house}:${startIso}:${endIso}`;
}

export function normalizeOrphanHorizon(value: unknown): OrphanHorizon {
  if (value === 'all' || value === 30 || value === 60 || value === 90 || value === 180) return value;
  return 90;
}

export function formatOrphanHorizon(horizon: OrphanHorizon): string {
  if (horizon === 'all') return 'All';
  return `${horizon}d`;
}

export function resolveOrphanToday(value: string | undefined): string {
  if (value && isRealDay(value)) return value;
  return denverToday();
}

export function formatOrphanMean(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return 'n/a';
  const rounded = Math.round((value + Number.EPSILON) * 10) / 10;
  if (Object.is(rounded, -0)) return '0';
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function orphanTextIsClean(text: string): boolean {
  return !OUTPUT_LEAK.test(text);
}

export function orphanEmptyMessage(reason: OrphanEmptyReason): string {
  if (reason === 'no_stays') {
    return 'No confirmed stays are in this view, so there are no orphan gaps to recover.';
  }
  return 'No orphan gaps of 1 to 4 nights sit between confirmed stays in this view.';
}

/**
 * A Friday or Saturday night wins. Otherwise a Sunday or Monday is a bridge.
 * Anything left is Tuesday through Thursday only.
 */
export function classifyGapShape(nightIsos: readonly string[]): OrphanGapShape {
  let sunMon = false;
  for (const iso of nightIsos) {
    if (!isRealDay(iso)) continue;
    const day = weekdayIndex(iso);
    if (day === 5 || day === 6) return 'friday_saturday_gold';
    if (day === 0 || day === 1) sunMon = true;
  }
  return sunMon ? 'sunday_monday_bridge' : 'midweek_pocket';
}

export function recommendedPlayFor(gapNights: number): OrphanPlay | null {
  if (gapNights === 1) return 'extend_adjacent_or_turnover';
  if (gapNights === 2) return 'relax_min_stay_or_extend';
  if (gapNights === 3 || gapNights === 4) return 'targeted_short_stay';
  return null;
}

/** House-care copy names only amenities that house actually has. */
export function houseCareAlternative(house: OrphanHouseId): string {
  if (house === 'river') {
    return 'Drain the hot tub, check the barrel sauna, confirm the three EV chargers, look over the septic, and walk the heated game garage.';
  }
  if (house === 'ranch') {
    return 'Detail the pergola hot tub, the detached casita, and the game room, and walk the fenced yard and lawn.';
  }
  return 'Check the stone fireplace, the fenced yard, the porch and balcony, and the grill.';
}

export function sanitizeGuestLabel(raw: string | null | undefined, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const stripped = raw
    .replaceAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, ' ')
    .replaceAll(/\b\d{3}[-.\s)]*\d{3}[-.\s]*\d{4}\b/g, ' ');
  const cut = stripped.split(/door\s*codes?|wi-?fi|passwords?/i)[0] ?? '';
  return firstNameToken(cut) ?? fallback;
}

export function scrubOwnerNote(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value
    .replaceAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, ' ')
    .replaceAll(/\b\d{3}[-.\s)]*\d{3}[-.\s]*\d{4}\b/g, ' ')
    .replaceAll(/\$\s?\d[\d,]*(?:\.\d{1,2})?/g, ' ')
    .replaceAll(/\b(?:book\s+now|instantly\s+book|pay\s+now|we will charge)\b/gi, ' ')
    .replaceAll(/\b(?:door\s*codes?|wi-?fi(?:\s+passwords?)?|passwords?)\b[^.\n]{0,48}/gi, ' ')
    .replaceAll(/\b(?!(?:19|20)\d{2}\b)\d{4,}\b/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
  return text.slice(0, ORPHAN_NOTE_LIMIT);
}

/** Quote commas, quotes, and line breaks. Prefix formula triggers so a spreadsheet does not execute them. */
export function escapeOrphanCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replaceAll('"', '""')}"`;
  return cell;
}

export function emptyOrphanDecisions(): OrphanDecisionState {
  return { version: 1, decisions: {} };
}

export function loadOrphanDecisions(store: Storage, opts?: { hideLindon?: boolean }): OrphanDecisionState {
  const parsed = parseStored(readRaw(store));
  if (opts?.hideLindon === true) return withoutLindon(parsed);
  return parsed;
}

export function saveOrphanDecisions(
  store: Storage,
  state: OrphanDecisionState,
  opts?: { hideLindon?: boolean },
): void {
  const incoming = normalizeState(state);
  let decisions = incoming.decisions;
  if (opts?.hideLindon === true) {
    const kept = lindonDecisions(parseStored(readRaw(store)));
    decisions = sortDecisions({ ...withoutLindon(incoming).decisions, ...kept });
  }
  try {
    store.setItem(ORPHAN_NIGHTS_STORAGE_KEY, JSON.stringify({ version: 1, decisions }));
  } catch {
    /* Storage can be blocked. The desk still shows this session. */
  }
}

export function setOrphanDecision(
  state: OrphanDecisionState,
  key: string,
  patch: { status?: OrphanDecisionStatus; note?: string },
  opts?: { hideLindon?: boolean },
): OrphanDecisionState {
  const base = normalizeState(state);
  if (!parseGapKey(key)) return base;
  if (opts?.hideLindon === true && key.startsWith('lindon:')) return base;
  const current = base.decisions[key] ?? { status: 'open' as const, note: '' };
  const status = patch.status !== undefined && isOrphanStatus(patch.status) ? patch.status : current.status;
  const note = patch.note === undefined ? current.note : scrubOwnerNote(patch.note);
  return {
    version: 1,
    decisions: sortDecisions({ ...base.decisions, [key]: { status, note } }),
  };
}

export function detectOrphanGaps(
  reservations: readonly unknown[] | null | undefined,
  options: {
    todayIso?: string;
    hideLindon?: boolean;
    horizon?: OrphanHorizon;
    house?: OrphanHouseFilter;
    minNights?: number;
    maxNights?: number;
  } = {},
): OrphanGap[] {
  const hideLindon = options.hideLindon === true;
  const todayIso = resolveOrphanToday(options.todayIso);
  const horizon = normalizeOrphanHorizon(options.horizon);
  const house = normalizeHouseFilter(options.house, hideLindon);
  const houses = housesFor(house, hideLindon);
  const bounds = nightBounds(options.minNights, options.maxNights);
  const stays = collectStays(reservations, hideLindon).filter((stay) => houses.includes(stay.house));
  const gaps: OrphanGap[] = [];
  for (const id of houses) {
    const blocks = mergeStays(stays.filter((stay) => stay.house === id));
    for (let index = 0; index < blocks.length - 1; index += 1) {
      const prev = blocks[index];
      const next = blocks[index + 1];
      if (!prev || !next) continue;
      const gap = gapBetween(id, prev, next, bounds, todayIso, horizon);
      if (gap) gaps.push(gap);
    }
  }
  gaps.sort(
    (left, right) =>
      left.startIso.localeCompare(right.startIso) ||
      HOUSE_RANK[left.house] - HOUSE_RANK[right.house] ||
      left.endIso.localeCompare(right.endIso),
  );
  return gaps;
}

export function summarizeOrphanGaps(gaps: readonly OrphanGap[], houses: readonly OrphanHouseId[]): OrphanSummary {
  const allowed = new Set(houses);
  const view = gaps.filter((gap) => allowed.has(gap.house));
  let nights = 0;
  let openGaps = 0;
  let unbookedNights = 0;
  let weekendTouching = 0;
  let actioned = 0;
  let resolved = 0;
  for (const gap of view) {
    nights += gap.gapNights;
    if (gap.status === 'open') openGaps += 1;
    else actioned += 1;
    if (gap.status !== 'filled') unbookedNights += gap.gapNights;
    if (gap.shape === 'friday_saturday_gold') weekendTouching += 1;
    if (isResolvedStatus(gap.status)) resolved += 1;
  }
  const byHouse = houses.map((house) => {
    const rows = view.filter((gap) => gap.house === house);
    const houseNights = rows.reduce((sum, gap) => sum + gap.gapNights, 0);
    return {
      house,
      label: ORPHAN_HOUSE_LABEL[house],
      shortLabel: ORPHAN_HOUSE_PILL[house],
      gaps: rows.length,
      nights: houseNights,
    };
  });
  const byLength = ([1, 2, 3, 4] as const).map((length) => ({
    nights: length,
    gaps: view.filter((gap) => gap.gapNights === length).length,
  }));
  return {
    gaps: view.length,
    nights,
    openGaps,
    unbookedNights,
    weekendTouching,
    actioned,
    resolved,
    meanNights: view.length === 0 ? null : nights / view.length,
    byHouse,
    byLength,
  };
}

export function formatOrphanActionBrief(input: {
  gaps: readonly OrphanGap[];
  todayIso: string;
  horizon: OrphanHorizon;
  hideLindon?: boolean;
  houses?: readonly OrphanHouseId[];
  confirmedStays?: number;
}): string {
  const hideLindon = input.hideLindon === true;
  const gaps = publicGaps(input.gaps, hideLindon);
  const houses = (input.houses ?? visibleOrphanHouses(hideLindon)).filter((house) => !hideLindon || house !== 'lindon');
  const summary = summarizeOrphanGaps(gaps, houses);
  const stayCount = input.confirmedStays ?? 0;
  const horizonLine = input.horizon === 'all' ? 'all forward dates' : `${input.horizon} days`;
  const houseLabels = houses.map((house) => ORPHAN_HOUSE_LABEL[house]).join(', ') || 'none';
  const lines = [
    'ORPHAN NIGHT RECOVERY BRIEF',
    `As of ${input.todayIso}. Horizon: ${horizonLine}. Houses: ${houseLabels}.`,
    `Confirmed stays in view: ${stayCount}.`,
    `Open orphan gaps: ${summary.openGaps}.`,
    `Unbooked gap nights: ${summary.unbookedNights}.`,
    `Weekend-touching gaps: ${summary.weekendTouching}.`,
    `Actioned / resolved: ${summary.actioned} / ${summary.resolved}.`,
    `Mean gap length (nights): ${formatOrphanMean(summary.meanNights)}.`,
    `By house: ${summary.byHouse
      .map((row) => `${row.label} ${row.gaps} ${row.gaps === 1 ? 'gap' : 'gaps'}, ${row.nights} ${row.nights === 1 ? 'night' : 'nights'}.`)
      .join(' ')}`,
    `By length: ${summary.byLength.map((row) => `${row.nights} ${row.nights === 1 ? 'night' : 'nights'} ${row.gaps}.`).join(' ')}`,
  ];
  if (gaps.length === 0) {
    lines.push(orphanEmptyMessage(stayCount === 0 ? 'no_stays' : 'no_gaps'));
  } else {
    lines.push('');
    for (const gap of gaps) lines.push(...gapBriefLines(gap));
  }
  lines.push('This desk counts orphan nights between confirmed stays. It does not invent rates or revenue.');
  return sealText(lines.join('\n'), WITHHELD_BRIEF);
}

export function buildOrphanNightsCsv(gaps: readonly OrphanGap[], opts?: { hideLindon?: boolean }): string {
  const rows = publicGaps(gaps, opts?.hideLindon === true);
  const lines = [ORPHAN_CSV_HEADER.join(',')];
  for (const gap of rows) {
    const cells = [
      gap.house,
      gap.startIso,
      gap.endIso,
      String(gap.gapNights),
      gap.weekdayBadges.join(' '),
      gap.shape,
      gap.recommendedPlay,
      gap.previousGuestLabel,
      gap.nextGuestLabel,
      gap.status,
      gap.note,
    ];
    lines.push(cells.map((cell) => escapeOrphanCsvCell(cell)).join(','));
  }
  const text = `${lines.join('\n')}\n`;
  return orphanTextIsClean(text) ? text : `${ORPHAN_CSV_HEADER.join(',')}\n`;
}

export function projectOrphanDesk(input: OrphanDeskInput = {}): OrphanDeskModel {
  const hideLindon = input.hideLindon === true;
  const todayIso = resolveOrphanToday(input.todayIso);
  const horizon = normalizeOrphanHorizon(input.horizon);
  const house = normalizeHouseFilter(input.house, hideLindon);
  const length = normalizeLength(input.length);
  const status = normalizeStatus(input.status);
  const houses = housesFor(house, hideLindon);
  const decisions = normalizeState(input.decisions ?? emptyOrphanDecisions());
  const detected = detectOrphanGaps(input.reservations, {
    todayIso,
    hideLindon,
    horizon,
    house,
    minNights: input.minNights,
    maxNights: input.maxNights,
  });
  const confirmedStays = countConfirmedStays(input.reservations, hideLindon, house);
  const gaps = overlayDecisions(detected, decisions).filter(
    (gap) => matchesLength(gap, length) && matchesStatus(gap, status),
  );
  const summary = summarizeOrphanGaps(gaps, houses);
  const emptyReason: OrphanEmptyReason | null =
    gaps.length > 0 ? null : confirmedStays === 0 ? 'no_stays' : 'no_gaps';
  const brief = formatOrphanActionBrief({
    gaps,
    todayIso,
    horizon,
    hideLindon,
    houses,
    confirmedStays,
  });
  const csv = buildOrphanNightsCsv(gaps, { hideLindon });
  return {
    todayIso,
    horizon,
    hideLindon,
    house,
    length,
    status,
    houses,
    confirmedStays,
    gaps,
    summary,
    brief,
    csv,
    emptyReason,
    emptyMessage: emptyReason ? orphanEmptyMessage(emptyReason) : null,
  };
}

function publicGaps(gaps: readonly OrphanGap[], hideLindon: boolean): OrphanGap[] {
  if (!hideLindon) return [...gaps];
  return gaps.filter((gap) => gap.house !== 'lindon');
}

function overlayDecisions(gaps: readonly OrphanGap[], decisions: OrphanDecisionState): OrphanGap[] {
  return gaps.map((gap) => {
    const row = decisions.decisions[gap.key];
    if (!row) return { ...gap, status: 'open', note: '' };
    return { ...gap, status: row.status, note: row.note };
  });
}

function matchesLength(gap: OrphanGap, length: OrphanLengthFilter): boolean {
  if (length === '1') return gap.gapNights === 1;
  if (length === '2') return gap.gapNights === 2;
  if (length === '3-4') return gap.gapNights === 3 || gap.gapNights === 4;
  return true;
}

function matchesStatus(gap: OrphanGap, status: OrphanStatusFilter): boolean {
  if (status === 'open') return gap.status === 'open';
  if (status === 'actioned') return gap.status !== 'open';
  return true;
}

function normalizeLength(value: unknown): OrphanLengthFilter {
  if (value === '1' || value === '2' || value === '3-4') return value;
  return 'all';
}

function normalizeStatus(value: unknown): OrphanStatusFilter {
  if (value === 'open' || value === 'actioned') return value;
  return 'all';
}

function normalizeHouseFilter(value: unknown, hideLindon: boolean): OrphanHouseFilter {
  const visible = visibleOrphanHouses(hideLindon);
  if (value === 'river' || value === 'ranch' || value === 'lindon') {
    return visible.includes(value) ? value : 'all';
  }
  return 'all';
}

function housesFor(house: OrphanHouseFilter, hideLindon: boolean): OrphanHouseId[] {
  const visible = visibleOrphanHouses(hideLindon);
  if (house === 'all') return visible;
  return visible.filter((id) => id === house);
}

function nightBounds(minNights: number | undefined, maxNights: number | undefined): NightBounds {
  return { min: clampNight(minNights, 1), max: clampNight(maxNights, 4) };
}

function clampNight(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return fallback;
  if (value < 1) return 1;
  if (value > 4) return 4;
  return value;
}

function countConfirmedStays(
  reservations: readonly unknown[] | null | undefined,
  hideLindon: boolean,
  house: OrphanHouseFilter,
): number {
  const houses = housesFor(house, hideLindon);
  return collectStays(reservations, hideLindon).filter((stay) => houses.includes(stay.house)).length;
}

function collectStays(reservations: readonly unknown[] | null | undefined, hideLindon: boolean): Stay[] {
  if (!Array.isArray(reservations)) return [];
  const stays: Stay[] = [];
  for (const item of reservations) {
    const stay = readStay(item, hideLindon);
    if (stay) stays.push(stay);
  }
  return stays;
}

function readStay(value: unknown, hideLindon: boolean): Stay | null {
  if (!isRecord(value)) return null;
  if (!isConfirmedOrphanStay(readStatus(value.status))) return null;
  if (typeof value.propertyId !== 'string' || typeof value.checkIn !== 'string' || typeof value.checkOut !== 'string') {
    return null;
  }
  const house = orphanHouseId(value.propertyId);
  if (!house || (hideLindon && house === 'lindon')) return null;
  const checkIn = value.checkIn.trim();
  const checkOut = value.checkOut.trim();
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || !(checkOut > checkIn)) return null;
  const guestName = typeof value.guestName === 'string' ? value.guestName : undefined;
  return {
    house,
    checkIn,
    checkOut,
    id: typeof value.id === 'string' ? value.id : '',
    arriveLabel: sanitizeGuestLabel(guestName, 'Arriving guest'),
    departLabel: sanitizeGuestLabel(guestName, 'Departing guest'),
  };
}

function readStatus(value: unknown): string | null | undefined {
  if (typeof value === 'string' || value == null) return value as string | null | undefined;
  return 'blocked';
}

function mergeStays(stays: readonly Stay[]): Block[] {
  const sorted = [...stays].sort((left, right) => {
    if (left.checkIn !== right.checkIn) return left.checkIn < right.checkIn ? -1 : 1;
    if (left.checkOut !== right.checkOut) return left.checkOut < right.checkOut ? -1 : 1;
    if (left.id !== right.id) return left.id < right.id ? -1 : 1;
    return 0;
  });
  const blocks: Block[] = [];
  for (const stay of sorted) {
    const last = blocks[blocks.length - 1];
    if (!last || stay.checkIn >= last.checkOut) {
      blocks.push({
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        arriveLabel: stay.arriveLabel,
        departLabel: stay.departLabel,
      });
      continue;
    }
    if (stay.checkOut > last.checkOut) {
      last.checkOut = stay.checkOut;
      last.departLabel = stay.departLabel;
    }
  }
  return blocks;
}

function gapBetween(
  house: OrphanHouseId,
  prev: Block,
  next: Block,
  bounds: NightBounds,
  todayIso: string,
  horizon: OrphanHorizon,
): OrphanGap | null {
  const startIso = prev.checkOut;
  const endIso = next.checkIn;
  const gapNights = asGapNights(utcDaySpan(startIso, endIso));
  if (!gapNights || gapNights < bounds.min || gapNights > bounds.max) return null;
  if (!gapInHorizon(startIso, endIso, todayIso, horizon)) return null;
  const nights = Array.from({ length: gapNights }, (_, offset) => addDays(startIso, offset));
  const recommendedPlay = recommendedPlayFor(gapNights);
  if (!recommendedPlay) return null;
  const weekdayBadges = nights.map((iso) => WEEKDAY_SHORT[weekdayIndex(iso)] ?? 'Day');
  const houseLabel = ORPHAN_HOUSE_LABEL[house];
  return {
    key: orphanGapKey(house, startIso, endIso),
    house,
    houseLabel,
    startIso,
    endIso,
    gapNights,
    nights,
    weekdayBadges,
    shape: classifyGapShape(nights),
    recommendedPlay,
    playLine: playLineFor(recommendedPlay),
    previousGuestLabel: prev.departLabel,
    nextGuestLabel: next.arriveLabel,
    previousCheckIn: prev.checkIn,
    previousCheckOut: prev.checkOut,
    nextCheckIn: next.checkIn,
    nextCheckOut: next.checkOut,
    houseCare: houseCareAlternative(house),
    outreachDrafts: buildDrafts({
      houseLabel,
      startIso,
      endIso,
      gapNights,
      previousGuestLabel: prev.departLabel,
      nextGuestLabel: next.arriveLabel,
    }),
    status: 'open',
    note: '',
  };
}

function asGapNights(value: number | null): 1 | 2 | 3 | 4 | null {
  if (value === 1 || value === 2 || value === 3 || value === 4) return value;
  return null;
}

function gapInHorizon(startIso: string, endIso: string, todayIso: string, horizon: OrphanHorizon): boolean {
  if (!(endIso > todayIso)) return false;
  if (horizon === 'all') return true;
  return startIso < addDays(todayIso, horizon);
}

function playLineFor(play: OrphanPlay): string {
  if (play === 'extend_adjacent_or_turnover') {
    return 'Offer the departing guest a late checkout or an extra night, or offer the incoming guest an early arrival or an extra night. Otherwise hold the night for house care.';
  }
  if (play === 'relax_min_stay_or_extend') {
    return 'Consider a two-night minimum-stay exception, or ask either adjacent guest about a shoulder extension.';
  }
  return 'Offer this short stay through a direct inquiry, or ask either adjacent guest about a shoulder extension.';
}

function buildDrafts(input: {
  houseLabel: string;
  startIso: string;
  endIso: string;
  gapNights: 1 | 2 | 3 | 4;
  previousGuestLabel: string;
  nextGuestLabel: string;
}): OrphanOutreachDrafts {
  const open = nightsAreOpen(input.gapNights);
  const extend = [
    `Hello ${input.previousGuestLabel},`,
    '',
    `You check out of the ${input.houseLabel} on ${input.startIso}. ${open} after that checkout, before the next guest arrives on ${input.endIso}.`,
    '',
    'If you would like to stay for an extra night, reply to your host and ask. This is an optional inquiry. It does not confirm the extra night.',
    '',
    'Utah Mountain Luxury',
  ].join('\n');
  const arrive = [
    `Hello ${input.nextGuestLabel},`,
    '',
    `You check in to the ${input.houseLabel} on ${input.endIso}. ${open} before that arrival, starting ${input.startIso}.`,
    '',
    'If you would like to arrive sooner, reply to your host and ask. This is an optional inquiry. It does not confirm an earlier arrival.',
    '',
    'Utah Mountain Luxury',
  ].join('\n');
  return {
    extendDepartureDraft: orphanTextIsClean(extend) ? extend : DEPART_FALLBACK,
    arriveEarlyDraft: orphanTextIsClean(arrive) ? arrive : ARRIVE_FALLBACK,
  };
}

function nightsAreOpen(count: 1 | 2 | 3 | 4): string {
  if (count === 1) return 'One night is open';
  const word = NIGHT_WORD[count];
  return `${word.charAt(0).toUpperCase()}${word.slice(1)} nights are open`;
}

function gapBriefLines(gap: OrphanGap): string[] {
  const nightWord = gap.gapNights === 1 ? 'night' : 'nights';
  return [
    `${gap.houseLabel} · ${gap.startIso} → ${gap.endIso} · ${gap.gapNights} ${nightWord} · ${SHAPE_LABEL[gap.shape]} · ${PLAY_LABEL[gap.recommendedPlay]}`,
    `Weekdays: ${gap.weekdayBadges.join(', ')}.`,
    `Between ${gap.previousGuestLabel} and ${gap.nextGuestLabel}. Status: ${ORPHAN_STATUS_LABEL[gap.status]}.`,
    gap.note ? `Note: ${gap.note}` : 'Note: none.',
    `Play: ${gap.playLine}`,
    `House care: ${gap.houseCare}`,
    'Outreach, extra night after checkout:',
    gap.outreachDrafts.extendDepartureDraft,
    'Outreach, earlier arrival:',
    gap.outreachDrafts.arriveEarlyDraft,
    '',
  ];
}

function sealText(text: string, withheld: string): string {
  const sealed = text.endsWith('\n') ? text : `${text}\n`;
  return orphanTextIsClean(sealed) ? sealed : withheld;
}

function firstNameToken(text: string): string | null {
  const cleaned = text.replace(/[^A-Za-z\s'-]/g, ' ');
  for (const token of cleaned.split(/\s+/)) {
    if (!token) continue;
    const name = tidyName(token);
    if (name) return name;
  }
  return null;
}

function tidyName(token: string): string | null {
  if (!/^[A-Za-z][A-Za-z'-]*$/.test(token) || token.length < 2 || token.length > 24) return null;
  return token
    .split(/([-'])/)
    .map((part) => {
      if (part === '-' || part === "'") return part;
      if (!part) return '';
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join('');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseGapKey(key: string): { house: OrphanHouseId; startIso: string; endIso: string } | null {
  const match = /^(river|ranch|lindon):(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/.exec(key);
  if (!match) return null;
  const house = match[1];
  const startIso = match[2];
  const endIso = match[3];
  if (house !== 'river' && house !== 'ranch' && house !== 'lindon') return null;
  if (!startIso || !endIso || !isRealDay(startIso) || !isRealDay(endIso) || !(endIso > startIso)) return null;
  return { house, startIso, endIso };
}

function readRaw(store: Storage): string | null {
  try {
    return store.getItem(ORPHAN_NIGHTS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseStored(raw: string | null): OrphanDecisionState {
  if (!raw) return emptyOrphanDecisions();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.decisions)) return emptyOrphanDecisions();
    return parseDecisions(parsed.decisions);
  } catch {
    return emptyOrphanDecisions();
  }
}

function parseDecisions(input: Record<string, unknown>): OrphanDecisionState {
  const decisions: OrphanDecisionMap = {};
  for (const [key, value] of Object.entries(input)) {
    if (!parseGapKey(key) || !isRecord(value) || !isOrphanStatus(value.status)) continue;
    decisions[key] = { status: value.status, note: scrubOwnerNote(value.note) };
  }
  return { version: 1, decisions: sortDecisions(decisions) };
}

function normalizeState(state: OrphanDecisionState | null | undefined): OrphanDecisionState {
  if (!state || state.version !== 1 || !isRecord(state.decisions)) return emptyOrphanDecisions();
  return parseDecisions(state.decisions);
}

function sortDecisions(decisions: OrphanDecisionMap): OrphanDecisionMap {
  const sorted: OrphanDecisionMap = {};
  for (const key of Object.keys(decisions).sort()) {
    const row = decisions[key];
    if (row) sorted[key] = row;
  }
  return sorted;
}

function withoutLindon(state: OrphanDecisionState): OrphanDecisionState {
  const decisions: OrphanDecisionMap = {};
  for (const [key, value] of Object.entries(state.decisions)) {
    if (!key.startsWith('lindon:')) decisions[key] = value;
  }
  return { version: 1, decisions };
}

function lindonDecisions(state: OrphanDecisionState): OrphanDecisionMap {
  const kept: OrphanDecisionMap = {};
  for (const [key, value] of Object.entries(state.decisions)) {
    if (key.startsWith('lindon:')) kept[key] = value;
  }
  return kept;
}
