/**
 * Owner pre-arrival access desk for the next 14 days.
 *
 * Reads confirmed reservations and the published house catalog, house rules, and
 * River unit table. Checkmarks live in `uml-access-readiness-v1`. A partner save
 * (`hideLindon`) writes Ranch and River only, then puts Lindon checkmarks back
 * unchanged.
 *
 * Entry secrets, network secrets, guest contact fields, and money figures are
 * never written or shown. A stay link is only a yes or no.
 */
import type { Reservation } from './api';
import { houseProfile } from './house-catalog';
import { houseRules } from './house-rules';
import { addDays, isRealDay } from './market/dates';
import { RIVER_UNIT_DETAIL, RIVER_UNITS, isRiverUnitId, type RiverUnitId } from './river-units';

export const ACCESS_READINESS_STORAGE_KEY = 'uml-access-readiness-v1';
export const ACCESS_WINDOW_DAYS = 14;

export const ACCESS_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type AccessHouseId = (typeof ACCESS_HOUSES)[number];

export const OWNER_STEP_IDS = [
  'lock-battery',
  'path-lighting',
  'wing-divider',
  'hot-tub-preheat',
  'sauna-preheat',
] as const;
export type OwnerStepId = (typeof OWNER_STEP_IDS)[number];

export const STEP_IDS = ['stay-link', ...OWNER_STEP_IDS] as const;
export type StepId = (typeof STEP_IDS)[number];

export type ReadinessStatus = 'ready' | 'attention_24h' | 'pending';

export type AccessStay = Pick<
  Reservation,
  'id' | 'guestName' | 'propertyId' | 'checkIn' | 'checkOut' | 'status' | 'units' | 'surveyToken'
>;

export type AccessStep = {
  id: StepId;
  label: string;
  detail: string;
  published: string | null;
  owner: boolean;
  done: boolean;
};

export type WingKind = 'whole' | 'single' | 'split';

export type AccessArrival = {
  stayId: string;
  house: AccessHouseId;
  houseLabel: string;
  place: string;
  checkIn: string;
  checkOut: string;
  guestLabel: string;
  wingKind: WingKind;
  wingId: string | null;
  wingName: string | null;
  singleWing: boolean;
  within24h: boolean;
  status: ReadinessStatus;
  steps: AccessStep[];
  verified: number;
  total: number;
};

export type AccessCounts = {
  arrivals: number;
  ready: number;
  attention24h: number;
  pending: number;
};

export type AccessAudit = {
  todayIso: string;
  throughIso: string;
  windowDays: number;
  hideLindon: boolean;
  arrivals: AccessArrival[];
  alerts: AccessArrival[];
  counts: AccessCounts;
  summary: string;
};

export type AccessMark = {
  stayId: string;
  house: AccessHouseId;
  steps: OwnerStepId[];
};

export type AccessLog = {
  version: 1;
  marks: AccessMark[];
};

export type AccessOptions = {
  hideLindon?: boolean;
};

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type WingBooking =
  | { kind: 'whole' }
  | { kind: 'single'; unitId: RiverUnitId; unitName: string }
  | { kind: 'split'; units: Array<{ unitId: RiverUnitId; unitName: string }> };

export type AccessCitations = {
  approach: string | null;
  hotTub: string | null;
  sauna: string | null;
  hotTubRule: string | null;
  saunaRule: string | null;
};

export const ACCESS_HOUSE_LABEL: Record<AccessHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const STATUS_LABEL: Record<ReadinessStatus, string> = {
  ready: 'Ready',
  attention_24h: 'Attention within 24 hours',
  pending: 'Pending',
};

const STEP_HOUSE: Record<OwnerStepId, readonly AccessHouseId[]> = {
  'lock-battery': ACCESS_HOUSES,
  'path-lighting': ACCESS_HOUSES,
  'wing-divider': ['river'],
  'hot-tub-preheat': ['river', 'ranch'],
  'sauna-preheat': ['river'],
};

const HOUSE_ORDER: Record<AccessHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

/** Blank is confirmed. Cancelled, blocked, declined, and open requests are not. */
const NOT_CONFIRMED = new Set([
  'cancelled',
  'canceled',
  'blocked',
  'declined',
  'inquiry',
  'requested',
  'request',
  'pending',
  'hold',
  'held',
  'expired',
  'draft',
]);

const LEAK =
  /door\s*codes?|entry\s*codes?|gate\s*codes?|\bpins?\b|wi-?fi|passwords?|payouts?|@[a-z0-9.-]+\.[a-z]{2,}|(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|\$\s?\d/i;

export function readinessStatusLabel(status: ReadinessStatus): string {
  return STATUS_LABEL[status];
}

export function isAccessHouse(value: unknown): value is AccessHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isOwnerStepId(value: unknown): value is OwnerStepId {
  return typeof value === 'string' && (OWNER_STEP_IDS as readonly string[]).includes(value);
}

export function visibleAccessHouses(opts?: AccessOptions): AccessHouseId[] {
  if (opts?.hideLindon === true) return ['river', 'ranch'];
  return [...ACCESS_HOUSES];
}

export function isConfirmedArrival(status: string | undefined | null): boolean {
  if (typeof status !== 'string') return status == null;
  const value = status.trim().toLowerCase();
  if (!value) return true;
  return !NOT_CONFIRMED.has(value);
}

export function accessTextIsClean(text: string): boolean {
  return !LEAK.test(text);
}

export function emptyAccessLog(): AccessLog {
  return { version: 1, marks: [] };
}

/** Which published River wings a stay lists. Empty or all three means the whole house. */
export function riverWingBooking(units: readonly string[] | undefined): WingBooking {
  const wanted = new Set<RiverUnitId>();
  if (Array.isArray(units)) {
    for (const raw of units) {
      if (typeof raw !== 'string') continue;
      const id = raw.trim();
      if (isRiverUnitId(id)) wanted.add(id);
    }
  }
  const listed = RIVER_UNIT_DETAIL.filter((unit) => wanted.has(unit.id));
  if (listed.length === 0 || listed.length === RIVER_UNITS.length) return { kind: 'whole' };
  if (listed.length === 1) {
    const unit = listed[0]!;
    return { kind: 'single', unitId: unit.id, unitName: unit.name };
  }
  return {
    kind: 'split',
    units: listed.map((unit) => ({ unitId: unit.id, unitName: unit.name })),
  };
}

function isPublicCopy(text: string): boolean {
  const line = text.trim();
  if (!line || line.length > 240) return false;
  return accessTextIsClean(line);
}

function amenityItem(house: AccessHouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    for (const item of group.items) {
      const name = item.trim();
      if (pattern.test(name) && isPublicCopy(name)) return name;
    }
  }
  return null;
}

function matchingRule(house: AccessHouseId, pattern: RegExp): string | null {
  for (const rule of houseRules(house)) {
    const text = rule.text.trim();
    if (pattern.test(text) && isPublicCopy(text)) return text;
  }
  return null;
}

/** Porch, drive, and parking lines, plus heat only where that house publishes it. */
export function accessCitations(house: AccessHouseId): AccessCitations {
  const approach =
    amenityItem(house, /\bporch\b/i) ?? amenityItem(house, /\bdriveway\b/i) ?? amenityItem(house, /\bparking\b/i);
  const hotTub = house === 'lindon' ? null : amenityItem(house, /\bhot tub\b/i);
  const sauna = house === 'river' ? amenityItem(house, /\bsauna\b/i) : null;
  return {
    approach,
    hotTub,
    sauna,
    hotTubRule: hotTub ? matchingRule(house, /\bhot tub\b/i) : null,
    saunaRule: sauna ? matchingRule(house, /\bsauna\b/i) : null,
  };
}

function safeStayId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id)) return null;
  if (!isPublicCopy(id)) return null;
  if (/^\d{7,}$/.test(id)) return null;
  return id;
}

function guestLabel(name: unknown): string {
  if (typeof name !== 'string') return 'Guest';
  const text = name.replace(/\s+/g, ' ').trim();
  if (!text || text.length > 60 || !isPublicCopy(text)) return 'Guest';
  if (!/^[A-Za-z][A-Za-z .'-]{0,59}$/.test(text)) return 'Guest';
  return text;
}

function stayLinkOnFile(token: string | undefined): boolean {
  if (typeof token !== 'string') return false;
  const value = token.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{5,79}$/.test(value)) return false;
  return isPublicCopy(value);
}

function within24h(checkIn: string, today: string): boolean {
  return checkIn >= today && checkIn <= addDays(today, 1);
}

function statusFor(allDone: boolean, soon: boolean): ReadinessStatus {
  if (allDone) return 'ready';
  if (soon) return 'attention_24h';
  return 'pending';
}

function plain(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function makeStep(input: {
  id: StepId;
  label: string;
  detail: string;
  published: string | null;
  owner: boolean;
  done: boolean;
}): AccessStep {
  return {
    id: input.id,
    label: input.label,
    detail: plain(input.detail),
    published: input.published,
    owner: input.owner,
    done: input.done,
  };
}

function heatLabel(kind: 'tub' | 'sauna', published: string): string {
  if (kind === 'sauna') return /\bbarrel\b/i.test(published) ? 'Barrel sauna pre-heat verified' : 'Sauna pre-heat verified';
  return /\bpergola\b/i.test(published) ? 'Pergola hot tub pre-heat verified' : 'Hot tub pre-heat verified';
}

function heatScope(booking: WingBooking): string | null {
  if (booking.kind === 'whole') return null;
  if (booking.kind === 'split') return 'Shared grounds on the River House, outside the booked wings.';
  if (booking.unitId === 'main-lodge') return `Outside on the River House grounds, not inside ${booking.unitName}.`;
  return `Shared grounds on the River House, outside ${booking.unitName}.`;
}

function heatDetail(published: string, rule: string | null, scope: string | null): string {
  const parts = [`Pre-heat where published: ${published}.`];
  if (rule && !parts[0]!.includes(rule)) parts.push(rule.endsWith('.') ? rule : `${rule}.`);
  if (scope) parts.push(scope);
  return parts.join(' ');
}

function placeFor(house: AccessHouseId, booking: WingBooking): string {
  const label = ACCESS_HOUSE_LABEL[house];
  if (booking.kind === 'single') return `${label} — ${booking.unitName}`;
  if (booking.kind === 'split') return `${label} — ${booking.units.map((unit) => unit.unitName).join(' + ')}`;
  return label;
}

function wingFields(booking: WingBooking): Pick<AccessArrival, 'wingKind' | 'wingId' | 'wingName' | 'singleWing'> {
  if (booking.kind === 'single') {
    return { wingKind: 'single', wingId: booking.unitId, wingName: booking.unitName, singleWing: true };
  }
  if (booking.kind === 'split') {
    return {
      wingKind: 'split',
      wingId: null,
      wingName: booking.units.map((unit) => unit.unitName).join(' + '),
      singleWing: false,
    };
  }
  return { wingKind: 'whole', wingId: null, wingName: null, singleWing: false };
}

function dividerStep(booking: Exclude<WingBooking, { kind: 'whole' }>, done: boolean): AccessStep {
  if (booking.kind === 'single') {
    return makeStep({
      id: 'wing-divider',
      label: 'River wing divider verified',
      detail: `Single wing: ${booking.unitName}. Confirm the interior wing divider is locked before arrival.`,
      published: booking.unitName,
      owner: true,
      done,
    });
  }
  const names = booking.units.map((unit) => unit.unitName).join(' and ');
  return makeStep({
    id: 'wing-divider',
    label: 'River wing divider verified',
    detail: `Split wings: ${names}. Confirm the interior wing divider is locked before arrival.`,
    published: names,
    owner: true,
    done,
  });
}

function checkedSteps(log: AccessLog, stayId: string, house: AccessHouseId): Set<OwnerStepId> {
  const mark = log.marks.find((row) => row.stayId === stayId && row.house === house);
  return new Set(mark?.steps ?? []);
}

function buildArrival(stay: AccessStay, house: AccessHouseId, stayId: string, today: string, log: AccessLog): AccessArrival {
  const booking = house === 'river' ? riverWingBooking(stay.units) : { kind: 'whole' as const };
  const cites = accessCitations(house);
  const done = checkedSteps(log, stayId, house);
  const scope = house === 'river' ? heatScope(booking) : null;
  const steps: AccessStep[] = [
    makeStep({
      id: 'stay-link',
      label: 'Unique stay link generated',
      detail: stayLinkOnFile(stay.surveyToken)
        ? 'A unique stay link is on this booking.'
        : 'No unique stay link is on this booking yet.',
      published: null,
      owner: false,
      done: stayLinkOnFile(stay.surveyToken),
    }),
    makeStep({
      id: 'lock-battery',
      label: 'Door-lock battery checked',
      detail: 'Check the door-lock battery before arrival. Nothing to type is stored on this desk.',
      published: null,
      owner: true,
      done: done.has('lock-battery'),
    }),
    makeStep({
      id: 'path-lighting',
      label: 'Exterior path and porch lighting verified',
      detail: cites.approach
        ? `Verify the exterior path and the lighting before dark. Published: ${cites.approach}.`
        : 'Verify the exterior path and the lighting before dark.',
      published: cites.approach,
      owner: true,
      done: done.has('path-lighting'),
    }),
  ];
  if (booking.kind !== 'whole') steps.push(dividerStep(booking, done.has('wing-divider')));
  if (cites.hotTub) {
    steps.push(
      makeStep({
        id: 'hot-tub-preheat',
        label: heatLabel('tub', cites.hotTub),
        detail: heatDetail(cites.hotTub, cites.hotTubRule, scope),
        published: cites.hotTub,
        owner: true,
        done: done.has('hot-tub-preheat'),
      }),
    );
  }
  if (cites.sauna) {
    steps.push(
      makeStep({
        id: 'sauna-preheat',
        label: heatLabel('sauna', cites.sauna),
        detail: heatDetail(cites.sauna, cites.saunaRule, scope),
        published: cites.sauna,
        owner: true,
        done: done.has('sauna-preheat'),
      }),
    );
  }
  const verified = steps.filter((step) => step.done).length;
  const soon = within24h(stay.checkIn, today);
  return {
    stayId,
    house,
    houseLabel: ACCESS_HOUSE_LABEL[house],
    place: placeFor(house, booking),
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    guestLabel: guestLabel(stay.guestName),
    ...wingFields(booking),
    within24h: soon,
    status: statusFor(verified === steps.length, soon),
    steps,
    verified,
    total: steps.length,
  };
}

function acceptStay(
  stay: AccessStay,
  today: string,
  through: string,
  hideLindon: boolean,
): { house: AccessHouseId; stayId: string } | null {
  if (hideLindon && stay.propertyId === 'lindon') return null;
  if (!isAccessHouse(stay.propertyId)) return null;
  if (!isConfirmedArrival(stay.status)) return null;
  const stayId = safeStayId(stay.id);
  if (!stayId) return null;
  if (!isRealDay(stay.checkIn) || !isRealDay(stay.checkOut)) return null;
  if (stay.checkOut <= stay.checkIn) return null;
  if (stay.checkIn < today || stay.checkIn > through) return null;
  return { house: stay.propertyId, stayId };
}

function sortArrivals(rows: readonly AccessArrival[]): AccessArrival[] {
  return [...rows].sort((a, b) => {
    if (a.checkIn !== b.checkIn) return a.checkIn < b.checkIn ? -1 : 1;
    if (a.house !== b.house) return HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
    if (a.stayId !== b.stayId) return a.stayId < b.stayId ? -1 : 1;
    return 0;
  });
}

function countArrivals(arrivals: readonly AccessArrival[]): AccessCounts {
  let ready = 0;
  let attention24h = 0;
  let pending = 0;
  for (const row of arrivals) {
    if (row.status === 'ready') ready += 1;
    else if (row.status === 'attention_24h') attention24h += 1;
    else pending += 1;
  }
  return { arrivals: arrivals.length, ready, attention24h, pending };
}

function oneLine(row: AccessArrival): string {
  return `${row.place} · ${row.checkIn} · ${row.guestLabel} · ${row.verified} of ${row.total} verified`;
}

function seal(text: string): string {
  const body = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/\n+$/g, '');
  const sealed = `${body}\n`;
  if (accessTextIsClean(sealed)) return sealed;
  return 'PRE-ARRIVAL OPS SUMMARY\nThis summary was withheld because it failed the privacy check.\n';
}

function renderSummary(todayIso: string, throughIso: string, arrivals: readonly AccessArrival[], alerts: readonly AccessArrival[], counts: AccessCounts): string {
  if (!isRealDay(todayIso) || !isRealDay(throughIso)) {
    return seal('PRE-ARRIVAL OPS SUMMARY\nNo window. The desk date could not be read.');
  }
  const lines = [
    'PRE-ARRIVAL OPS SUMMARY',
    `Window: ${todayIso} through ${throughIso} (${ACCESS_WINDOW_DAYS} days)`,
    `Arrivals: ${counts.arrivals}`,
    `Ready: ${counts.ready}`,
    `Attention within 24 hours: ${counts.attention24h}`,
    `Pending: ${counts.pending}`,
    '',
    '24-hour alerts',
  ];
  if (alerts.length === 0) lines.push('- None');
  else for (const row of alerts) lines.push(`- ${oneLine(row)}`);
  lines.push('', 'Arrivals');
  if (arrivals.length === 0) {
    lines.push('- None');
  } else {
    for (const row of arrivals) {
      lines.push(`- ${oneLine(row)} · ${readinessStatusLabel(row.status)}`);
      for (const step of row.steps) {
        lines.push(`  ${step.label}: ${step.done ? 'verified' : 'open'}`);
        lines.push(`    ${step.detail}`);
      }
      lines.push('');
    }
  }
  return seal(lines.join('\n'));
}

function packAudit(todayIso: string, throughIso: string, hideLindon: boolean, arrivals: readonly AccessArrival[]): AccessAudit {
  const ordered = sortArrivals(arrivals);
  const alerts = ordered.filter((row) => row.status === 'attention_24h');
  const counts = countArrivals(ordered);
  return {
    todayIso,
    throughIso,
    windowDays: ACCESS_WINDOW_DAYS,
    hideLindon,
    arrivals: ordered,
    alerts,
    counts,
    summary: renderSummary(todayIso, throughIso, ordered, alerts, counts),
  };
}

export function buildAccessAudit(input: {
  reservations: readonly AccessStay[];
  todayIso: string;
  hideLindon?: boolean;
  log?: AccessLog;
}): AccessAudit {
  const hideLindon = input.hideLindon === true;
  const log = input.log ?? emptyAccessLog();
  if (!isRealDay(input.todayIso)) return packAudit(input.todayIso, '', hideLindon, []);
  const through = addDays(input.todayIso, ACCESS_WINDOW_DAYS);
  const arrivals: AccessArrival[] = [];
  for (const stay of input.reservations) {
    const accepted = acceptStay(stay, input.todayIso, through, hideLindon);
    if (!accepted) continue;
    arrivals.push(buildArrival(stay, accepted.house, accepted.stayId, input.todayIso, log));
  }
  return packAudit(input.todayIso, through, hideLindon, arrivals);
}

export function projectAccessAudit(audit: AccessAudit, house: AccessHouseId | 'all'): AccessAudit {
  if (house === 'all') return audit;
  if (audit.hideLindon && house === 'lindon') return packAudit(audit.todayIso, audit.throughIso, true, []);
  return packAudit(
    audit.todayIso,
    audit.throughIso,
    audit.hideLindon,
    audit.arrivals.filter((row) => row.house === house),
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function allowed(house: AccessHouseId, step: OwnerStepId): boolean {
  return STEP_HOUSE[step].includes(house);
}

function canonicalSteps(steps: readonly OwnerStepId[]): OwnerStepId[] {
  const have = new Set(steps);
  return OWNER_STEP_IDS.filter((step) => have.has(step));
}

function normalizeMarks(input: readonly AccessMark[]): AccessMark[] {
  const byId = new Map<string, AccessMark>();
  for (const mark of input) {
    const stayId = safeStayId(mark.stayId);
    if (!stayId || !isAccessHouse(mark.house)) continue;
    const steps = canonicalSteps(mark.steps.filter((step) => allowed(mark.house, step)));
    const prev = byId.get(stayId);
    if (!prev) {
      if (steps.length === 0) continue;
      byId.set(stayId, { stayId, house: mark.house, steps });
      continue;
    }
    if (prev.house !== mark.house) continue;
    const merged = canonicalSteps([...prev.steps, ...steps]);
    if (merged.length === 0) byId.delete(stayId);
    else byId.set(stayId, { stayId, house: prev.house, steps: merged });
  }
  return [...byId.values()].sort((a, b) => (a.stayId < b.stayId ? -1 : a.stayId > b.stayId ? 1 : 0));
}

function parseMark(value: unknown): AccessMark | null {
  if (!isRecord(value) || !Array.isArray(value.steps)) return null;
  const stayId = safeStayId(value.stayId);
  if (!stayId || !isAccessHouse(value.house)) return null;
  const house = value.house;
  const steps = canonicalSteps(value.steps.filter(isOwnerStepId).filter((step) => allowed(house, step)));
  if (steps.length === 0) return null;
  return { stayId, house, steps };
}

function parseStored(raw: string | null): AccessLog | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.marks)) return null;
  const marks: AccessMark[] = [];
  for (const entry of parsed.marks) {
    const mark = parseMark(entry);
    if (mark) marks.push(mark);
  }
  return { version: 1, marks: normalizeMarks(marks) };
}

export function parseAccessLog(raw: string | null): AccessLog | null {
  return parseStored(raw);
}

export function loadAccessLog(store: KeyValueStore, opts?: AccessOptions): AccessLog {
  try {
    const parsed = parseStored(store.getItem(ACCESS_READINESS_STORAGE_KEY));
    if (!parsed) return emptyAccessLog();
    if (opts?.hideLindon === true) return { version: 1, marks: parsed.marks.filter((mark) => mark.house !== 'lindon') };
    return parsed;
  } catch {
    return emptyAccessLog();
  }
}

/**
 * Partner saves write Ranch and River, then put the previous Lindon checkmarks
 * back unchanged. Unreadable storage is left alone so a partner session cannot wipe it.
 */
export function saveAccessLog(store: KeyValueStore, log: AccessLog, opts?: AccessOptions): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const incoming = normalizeMarks(log.marks).filter((mark) => !(hideLindon && mark.house === 'lindon'));
    let marks = incoming;
    if (hideLindon) {
      const raw = store.getItem(ACCESS_READINESS_STORAGE_KEY);
      if (typeof raw === 'string' && raw.trim() !== '') {
        const previous = parseStored(raw);
        if (!previous) return;
        const kept = previous.marks.filter((mark) => mark.house === 'lindon');
        const keptIds = new Set(kept.map((mark) => mark.stayId));
        marks = normalizeMarks([...incoming.filter((mark) => !keptIds.has(mark.stayId)), ...kept]);
      }
    }
    store.setItem(ACCESS_READINESS_STORAGE_KEY, JSON.stringify({ version: 1, marks }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

export function withAccessStep(
  log: AccessLog,
  input: { stayId: string; house: AccessHouseId; stepId: OwnerStepId; done: boolean },
  opts?: AccessOptions,
): AccessLog {
  const base: AccessLog = { version: 1, marks: normalizeMarks(log.marks) };
  const stayId = safeStayId(input.stayId);
  if (!stayId || !isAccessHouse(input.house) || !allowed(input.house, input.stepId)) return base;
  if (opts?.hideLindon === true && input.house === 'lindon') return base;
  const marks = base.marks.map((mark) => ({ ...mark, steps: [...mark.steps] }));
  const index = marks.findIndex((mark) => mark.stayId === stayId);
  if (index === -1) {
    if (!input.done) return base;
    marks.push({ stayId, house: input.house, steps: [input.stepId] });
    return { version: 1, marks: normalizeMarks(marks) };
  }
  const current = marks[index]!;
  if (current.house !== input.house) return base;
  const nextSteps = input.done ? [...current.steps, input.stepId] : current.steps.filter((step) => step !== input.stepId);
  marks[index] = { ...current, steps: nextSteps };
  return { version: 1, marks: normalizeMarks(marks) };
}
