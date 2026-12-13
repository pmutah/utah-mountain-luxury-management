/**
 * Direct-booking conversion math for the owner desk.
 *
 * The live route is `GET /api/platform/funnel`.
 * `?window=7` and `?window=30` return visit counts for view, quote, checkout, and paid,
 * plus `quotedNotSent` (a quote that never reached checkout or paid) and `requests`.
 * The unwindowed read returns `{ step, house, total }` rows. Those rows are not distinct visits.
 *
 * Checkout is the hold on this site: a request was saved. Nothing here books a stay,
 * prices a night, or stores a name, address, phone, or device.
 */

export const FUNNEL_STEPS = ['view', 'quote', 'checkout', 'paid'] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];

export const FUNNEL_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type FunnelHouse = (typeof FUNNEL_HOUSES)[number];

export const HOUSE_LABEL: Record<FunnelHouse, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const STEP_LABEL: Record<FunnelStep, string> = {
  view: 'View',
  quote: 'Quote',
  checkout: 'Hold',
  paid: 'Paid',
};

/** Largest bar in the waterfall, in SVG user units. The fullest counted step uses this width. */
export const FUNNEL_BAR_MAX = 400;

/** A typed stay value above this is refused so a bad paste cannot become a revenue figure. */
export const MAX_ASSUMED_STAY_USD = 1_000_000;

export const SENSITIVITY_DISCLAIMER =
  'Sensitivity scenario only. Five or ten percentage points are added to the counted quote-to-hold rate. This is not a 5% relative bump, not a forecast, and not a booking.';

export const NO_STAY_VALUE_NOTE =
  'Recovered revenue is not estimated. The funnel stores visit counts, not prices, and no stay value was supplied.';

export const SENSITIVITY_LIFTS = [
  { id: 'plus-5', points: 5, liftPoints: 0.05, label: '+5 percentage points on quote-to-hold' },
  { id: 'plus-10', points: 10, liftPoints: 0.1, label: '+10 percentage points on quote-to-hold' },
] as const;

export type SensitivityId = (typeof SENSITIVITY_LIFTS)[number]['id'];

const TRACK_X = 168;
const BAR_H = 26;
const ROW = 62;
const CHART_TOP = 18;
const CHART_W = 680;

export function isFunnelStep(value: unknown): value is FunnelStep {
  return value === 'view' || value === 'quote' || value === 'checkout' || value === 'paid';
}

export function isFunnelHouse(value: unknown): value is FunnelHouse {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function visibleHouses(hideLindon?: boolean): FunnelHouse[] {
  return hideLindon === true ? ['river', 'ranch'] : ['river', 'ranch', 'lindon'];
}

export function pairLabel(from: FunnelStep, to: FunnelStep): string {
  return `${STEP_LABEL[from]} → ${STEP_LABEL[to]}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A counted total. Zero is a real zero. Missing, negative, NaN, and Infinity are not counts. */
export function readFiniteCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return value;
}

function roundPlaces(value: number, places: number): number | null {
  if (!Number.isFinite(value)) return null;
  const scale = 10 ** places;
  const rounded = Math.round(value * scale) / scale;
  return Number.isFinite(rounded) ? rounded : null;
}

function withZeroNote(reason: string): string {
  const trimmed = reason.trim();
  if (!trimmed) return 'The funnel could not be read. This is not a zero.';
  if (/not a zero/i.test(trimmed)) return trimmed.endsWith('.') ? trimmed : `${trimmed}.`;
  const base = trimmed.endsWith('.') ? trimmed.slice(0, -1) : trimmed;
  return `${base}. This is not a zero.`;
}

export function conversionRate(from: number, to: number): number | null {
  if (readFiniteCount(from) === null || readFiniteCount(to) === null) return null;
  if (from === 0) return null;
  const rate = to / from;
  return Number.isFinite(rate) ? rate : null;
}

export function dropOffRate(from: number, to: number): number | null {
  if (readFiniteCount(from) === null || readFiniteCount(to) === null) return null;
  if (from === 0) return null;
  if (to >= from) return 0;
  const rate = (from - to) / from;
  return Number.isFinite(rate) ? rate : null;
}

/** Visits that did not continue. Null when the earlier step was not a positive count. */
export function lostCount(from: number, to: number): number | null {
  if (readFiniteCount(from) === null || readFiniteCount(to) === null) return null;
  if (from === 0) return null;
  const lost = from - to;
  if (!Number.isFinite(lost)) return null;
  return lost > 0 ? lost : 0;
}

export type PairDrop = {
  from: FunnelStep;
  to: FunnelStep;
  fromCount: number | null;
  toCount: number | null;
  rate: number | null;
  dropOff: number | null;
  lost: number | null;
};

const PAIRS: ReadonlyArray<readonly [FunnelStep, FunnelStep]> = [
  ['view', 'quote'],
  ['quote', 'checkout'],
  ['checkout', 'paid'],
];

export function stepPairs(steps: readonly { step: FunnelStep; count: number | null }[]): PairDrop[] {
  const counts = new Map<FunnelStep, number | null>();
  for (const step of FUNNEL_STEPS) counts.set(step, null);
  for (const step of steps) counts.set(step.step, step.count);
  return PAIRS.map(([from, to]) => {
    const fromCount = counts.get(from) ?? null;
    const toCount = counts.get(to) ?? null;
    return {
      from,
      to,
      fromCount,
      toCount,
      rate: fromCount === null || toCount === null ? null : conversionRate(fromCount, toCount),
      dropOff: fromCount === null || toCount === null ? null : dropOffRate(fromCount, toCount),
      lost: fromCount === null || toCount === null ? null : lostCount(fromCount, toCount),
    };
  });
}

/** The steepest positive drop. An equal drop stays with the earlier step. */
export function worstDrop(pairs: readonly PairDrop[]): PairDrop | null {
  let worst: PairDrop | null = null;
  for (const pair of pairs) {
    if (pair.dropOff === null || pair.dropOff <= 0) continue;
    if (!worst || worst.dropOff === null || pair.dropOff > worst.dropOff) worst = pair;
  }
  return worst;
}

export type WindowStep = {
  step: FunnelStep;
  visits: number | null;
};

export type AbandonedRead =
  | { status: 'unread'; reason: string }
  | { status: 'measured'; quotedNotSent: number };

type WindowBase = {
  days: number | null;
  since: string | null;
  note: string | null;
  houseSplit: false;
  grain: 'visit';
};

export type WindowRead =
  | (WindowBase & {
      status: 'unread';
      reason: string;
      steps: null;
      pairs: null;
      abandoned: AbandonedRead;
      requests: null;
      bottleneck: null;
    })
  | (WindowBase & {
      status: 'empty' | 'measured';
      reason: string;
      steps: WindowStep[];
      pairs: PairDrop[];
      abandoned: AbandonedRead;
      requests: number | null;
      bottleneck: PairDrop | null;
    });

function readDays(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 365) return null;
  return Math.round(value);
}

function alignVisits(rows: unknown[]): WindowStep[] {
  const found = new Map<FunnelStep, number>();
  for (const row of rows) {
    if (!isRecord(row) || !isFunnelStep(row.step)) continue;
    const visits = readFiniteCount(row.visits);
    if (visits === null) continue;
    found.set(row.step, visits);
  }
  return FUNNEL_STEPS.map((step) => {
    const visits = found.get(step);
    return { step, visits: visits === undefined ? null : visits };
  });
}

function readAbandoned(funnel: Record<string, unknown>): AbandonedRead {
  const quotedNotSent = readFiniteCount(funnel.quotedNotSent);
  if (quotedNotSent === null) {
    return { status: 'unread', reason: 'Abandoned quotes were not in the response. This is not a zero.' };
  }
  return { status: 'measured', quotedNotSent };
}

function unreadWindow(reason: string, days: number | null, since: string | null, note: string | null): WindowRead {
  return {
    status: 'unread',
    reason: withZeroNote(reason),
    days,
    since,
    note,
    houseSplit: false,
    grain: 'visit',
    steps: null,
    pairs: null,
    abandoned: { status: 'unread', reason: 'Abandoned quotes were not read. This is not a zero.' },
    requests: null,
    bottleneck: null,
  };
}

function describeEmpty(steps: readonly WindowStep[]): string {
  const explicit = steps.filter((step) => step.visits !== null);
  if (explicit.length === 0) {
    return 'The read succeeded and no step count was returned. No zero was filled in.';
  }
  const listed = explicit.map((step) => `${STEP_LABEL[step.step]} ${step.visits}`).join(', ');
  return `The read succeeded. Counted: ${listed}. No chart is drawn for an empty window.`;
}

export function readWindow(body: unknown): WindowRead {
  const days = isRecord(body) ? readDays(body.days) : null;
  const since = isRecord(body) && typeof body.since === 'string' ? body.since : null;
  const note = isRecord(body) && typeof body.note === 'string' ? body.note : null;

  if (!isRecord(body) || body.stored !== true) {
    const reason = isRecord(body) && typeof body.reason === 'string' ? body.reason : 'The funnel window could not be read.';
    return unreadWindow(reason, days, since, note);
  }
  if (!isRecord(body.funnel) || !Array.isArray(body.funnel.steps)) {
    return unreadWindow('The funnel window had no step list.', days, since, note);
  }

  const steps = alignVisits(body.funnel.steps);
  const abandoned = readAbandoned(body.funnel);
  const requests = readFiniteCount(body.funnel.requests);
  const pairs = stepPairs(steps.map((step) => ({ step: step.step, count: step.visits })));
  const positiveStep = steps.some((step) => step.visits !== null && step.visits > 0);
  const positiveAbandoned = abandoned.status === 'measured' && abandoned.quotedNotSent > 0;
  const anyExplicit = steps.some((step) => step.visits !== null);
  const abandonedMeasured = abandoned.status === 'measured';

  if (!anyExplicit && !abandonedMeasured) {
    return unreadWindow('The funnel window had no usable step counts.', days, since, note);
  }

  const status = positiveStep || positiveAbandoned ? 'measured' : 'empty';
  return {
    status,
    reason: status === 'empty' ? describeEmpty(steps) : '',
    days,
    since,
    note,
    houseSplit: false,
    grain: 'visit',
    steps,
    pairs,
    abandoned,
    requests,
    bottleneck: status === 'measured' ? worstDrop(pairs) : null,
  };
}

export function emptyWindowCopy(window: WindowRead): string {
  if (window.status === 'measured') return '';
  return window.reason;
}

export type HouseStep = {
  step: FunnelStep;
  total: number | null;
};

export type HouseFunnel = {
  house: FunnelHouse;
  label: string;
  status: 'absent' | 'measured';
  steps: HouseStep[];
  pairs: PairDrop[];
  bottleneck: PairDrop | null;
};

export type CountsRead =
  | { status: 'unread'; reason: string; houses: []; omittedLindonRows: null; note: null; grain: 'row' }
  | { status: 'empty'; reason: string; houses: []; omittedLindonRows: number; note: string | null; grain: 'row' }
  | {
      status: 'measured';
      reason: string;
      houses: HouseFunnel[];
      omittedLindonRows: number;
      note: string | null;
      grain: 'row';
    };

function alignTotals(rows: readonly Record<string, unknown>[]): HouseStep[] {
  const found = new Map<FunnelStep, number>();
  for (const row of rows) {
    if (!isFunnelStep(row.step)) continue;
    const total = readFiniteCount(row.total);
    if (total === null) continue;
    found.set(row.step, total);
  }
  return FUNNEL_STEPS.map((step) => {
    const total = found.get(step);
    return { step, total: total === undefined ? null : total };
  });
}

function buildHouse(house: FunnelHouse, rows: readonly Record<string, unknown>[]): HouseFunnel {
  const steps = alignTotals(rows);
  const measured = steps.some((step) => step.total !== null);
  const pairs = stepPairs(steps.map((step) => ({ step: step.step, count: step.total })));
  return {
    house,
    label: HOUSE_LABEL[house],
    status: measured ? 'measured' : 'absent',
    steps,
    pairs,
    bottleneck: measured ? worstDrop(pairs) : null,
  };
}

export function readHouseCounts(body: unknown, hideLindon?: boolean): CountsRead {
  const hide = hideLindon === true;
  if (!isRecord(body) || body.stored !== true) {
    const reason = isRecord(body) && typeof body.reason === 'string' ? body.reason : 'Per-house counts were not read.';
    return { status: 'unread', reason: withZeroNote(reason), houses: [], omittedLindonRows: null, note: null, grain: 'row' };
  }
  if (!Array.isArray(body.counts)) {
    return {
      status: 'unread',
      reason: withZeroNote('The count list was not in the response.'),
      houses: [],
      omittedLindonRows: null,
      note: null,
      grain: 'row',
    };
  }

  const note = typeof body.note === 'string' ? body.note : null;
  if (body.counts.length === 0) {
    return {
      status: 'empty',
      reason: 'No funnel rows are stored. Per-house drop-off is not filled in with zeros.',
      houses: [],
      omittedLindonRows: 0,
      note,
      grain: 'row',
    };
  }

  let omittedLindonRows = 0;
  const kept: Record<string, unknown>[] = [];
  for (const row of body.counts) {
    if (!isRecord(row)) continue;
    if (hide && row.house === 'lindon') {
      omittedLindonRows += 1;
      continue;
    }
    kept.push(row);
  }

  const byHouse = new Map<FunnelHouse, Record<string, unknown>[]>();
  for (const row of kept) {
    if (!isFunnelHouse(row.house)) continue;
    const list = byHouse.get(row.house) ?? [];
    list.push(row);
    byHouse.set(row.house, list);
  }

  return {
    status: 'measured',
    reason: '',
    houses: visibleHouses(hide).map((house) => buildHouse(house, byHouse.get(house) ?? [])),
    omittedLindonRows,
    note,
    grain: 'row',
  };
}

/** Sum of explicit totals for houses still in view. Null when none of those houses returned the step. */
export function visibleStepTotal(counts: CountsRead, step: FunnelStep): number | null {
  if (counts.status !== 'measured') return null;
  let sum = 0;
  let any = false;
  for (const house of counts.houses) {
    const found = house.steps.find((row) => row.step === step);
    if (!found || found.total === null) continue;
    sum += found.total;
    any = true;
  }
  return any ? sum : null;
}

export type SensitivityBasis = 'measured' | 'unread' | 'no-quotes' | 'open-ratio';

export type SensitivityScenario = {
  id: SensitivityId;
  liftPoints: 0.05 | 0.1;
  label: string;
  kind: 'sensitivity';
  basis: SensitivityBasis;
  disclaimer: string;
  quoteVisits: number | null;
  holdVisits: number | null;
  currentRate: number | null;
  scenarioRate: number | null;
  additionalHolds: number | null;
  assumedDirectStayUsd: number | null;
  revenueUsd: number | null;
  revenueNote: string;
};

export function readStayValue(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > MAX_ASSUMED_STAY_USD) return null;
  return Math.round(value * 100) / 100;
}

export function parseAssumedStayValue(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$,\s]/g, '');
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return readStayValue(Number(cleaned));
}

function blankScenario(
  lift: (typeof SENSITIVITY_LIFTS)[number],
  basis: Exclude<SensitivityBasis, 'measured'>,
  quoteVisits: number | null,
  holdVisits: number | null,
  currentRate: number | null,
  assumedDirectStayUsd: number | null,
  revenueNote: string,
): SensitivityScenario {
  return {
    id: lift.id,
    liftPoints: lift.liftPoints,
    label: lift.label,
    kind: 'sensitivity',
    basis,
    disclaimer: SENSITIVITY_DISCLAIMER,
    quoteVisits,
    holdVisits,
    currentRate,
    scenarioRate: null,
    additionalHolds: null,
    assumedDirectStayUsd,
    revenueUsd: null,
    revenueNote,
  };
}

function buildScenario(
  quoteVisits: number | null,
  holdVisits: number | null,
  lift: (typeof SENSITIVITY_LIFTS)[number],
  assumedRaw: number | null,
): SensitivityScenario {
  const assumedDirectStayUsd = readStayValue(assumedRaw);
  if (quoteVisits === null || holdVisits === null) {
    return blankScenario(
      lift,
      'unread',
      quoteVisits,
      holdVisits,
      null,
      assumedDirectStayUsd,
      'Quote-to-hold was not counted, so recovered revenue is not estimated. This is not a zero.',
    );
  }
  if (quoteVisits === 0) {
    return blankScenario(
      lift,
      'no-quotes',
      0,
      holdVisits,
      null,
      assumedDirectStayUsd,
      'No quote visits were counted, so a higher rate has nothing to apply to. Recovered revenue is not estimated.',
    );
  }

  const currentRate = holdVisits / quoteVisits;
  if (!Number.isFinite(currentRate)) {
    return blankScenario(
      lift,
      'unread',
      quoteVisits,
      holdVisits,
      null,
      assumedDirectStayUsd,
      'Quote-to-hold did not produce a finite rate, so recovered revenue is not estimated.',
    );
  }
  if (currentRate > 1) {
    return blankScenario(
      lift,
      'open-ratio',
      quoteVisits,
      holdVisits,
      currentRate,
      assumedDirectStayUsd,
      'More holds were counted than quotes, so this is not a closed quote-to-hold rate. No lift is applied and recovered revenue is not estimated.',
    );
  }

  const room = Math.min(lift.liftPoints, Math.max(0, 1 - currentRate));
  const additionalRaw = quoteVisits * room;
  const additionalHolds = roundPlaces(additionalRaw, 4);
  const scenarioRate = roundPlaces(currentRate + room, 6);
  if (additionalHolds === null || scenarioRate === null) {
    return blankScenario(
      lift,
      'unread',
      quoteVisits,
      holdVisits,
      currentRate,
      assumedDirectStayUsd,
      'The lift did not produce a finite hold count, so recovered revenue is not estimated.',
    );
  }

  let revenueUsd: number | null = null;
  let revenueNote = NO_STAY_VALUE_NOTE;
  if (assumedDirectStayUsd !== null) {
    const revenue = roundPlaces(additionalHolds * assumedDirectStayUsd, 2);
    if (revenue === null) {
      revenueNote = 'The stay value did not produce a finite dollar figure, so recovered revenue is not estimated.';
    } else if (additionalHolds === 0) {
      revenueUsd = 0;
      revenueNote = `The lift adds no holds once the rate is capped at 100%, so recovered revenue is ${formatUsd(0)} on the supplied stay value. This is not a recorded booking.`;
    } else {
      revenueUsd = revenue;
      revenueNote = `Recovered revenue is additional holds × ${formatUsd(assumedDirectStayUsd)}, the stay value supplied for this scenario. It is not a recorded booking.`;
    }
  } else if (additionalHolds === 0) {
    revenueNote = 'The lift adds no holds once the rate is capped at 100%. Recovered revenue is not estimated because no stay value was supplied.';
  }

  return {
    id: lift.id,
    liftPoints: lift.liftPoints,
    label: lift.label,
    kind: 'sensitivity',
    basis: 'measured',
    disclaimer: SENSITIVITY_DISCLAIMER,
    quoteVisits,
    holdVisits,
    currentRate,
    scenarioRate,
    additionalHolds,
    assumedDirectStayUsd,
    revenueUsd,
    revenueNote,
  };
}

export function quoteToHoldScenarios(
  quoteVisits: number | null,
  holdVisits: number | null,
  assumedDirectStayUsd?: number | null,
): SensitivityScenario[] {
  return SENSITIVITY_LIFTS.map((lift) => buildScenario(quoteVisits, holdVisits, lift, assumedDirectStayUsd ?? null));
}

export function formatRate(rate: number | null): string {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return '—';
  return `${(rate * 100).toFixed(1)}%`;
}

export function formatCount(value: number | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (Number.isInteger(value)) return String(value);
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function formatHolds(value: number | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function formatUsd(value: number | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  const centsTotal = Math.round(Math.abs(value) * 100);
  const dollars = Math.floor(centsTotal / 100);
  const cents = centsTotal % 100;
  const withCommas = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${withCommas}.${String(cents).padStart(2, '0')}`;
}

export function sinceLabel(since: string | null): string | null {
  if (!since || !/^\d{4}-\d{2}-\d{2}/.test(since)) return null;
  return since.slice(0, 10);
}

export type RecoveryRecipe = {
  id: string;
  agent: 'muse' | 'apex';
  title: string;
  ready: boolean;
  sends: false;
  reason: string;
  draft: string;
};

const SHOULDER_DRAFT = [
  'Shoulder-season direct-savings callout',
  '',
  'Place this beside the quote in spring and fall, before the visitor leaves the page.',
  '',
  'Book direct with Utah Mountain Luxury and the stay is the host price. A marketplace listing adds its own guest fee on top. Point to the savings line the live quote already calculates. Do not type a dollar amount into this callout.',
  '',
  'Muse can hold the wording. A person places it. This studio does not publish it.',
].join('\n');

const ABANDONED_DRAFT = [
  'Subject: Your dates are still open to request',
  '',
  'You picked dates and stopped before sending the request. Sending the request holds the dates. No card is charged to ask.',
  '',
  'If the dates still work, return to the same quote and send it. The live quote shows the direct stay. Do not add a dollar figure in this note.',
  '',
  'This is a 24-hour follow-up draft. It is not an email. The funnel stores no name, address, or phone, so a person chooses the recipient. Apex does not send it from here.',
].join('\n');

function houseList(hideLindon: boolean): string {
  const labels = visibleHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  if (labels.length <= 1) return labels.join('');
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  const last = labels[labels.length - 1] ?? '';
  return `${labels.slice(0, -1).join(', ')}, and ${last}`;
}

function recipe(
  id: string,
  agent: 'muse' | 'apex',
  title: string,
  ready: boolean,
  reason: string,
  draft: string,
): RecoveryRecipe {
  return { id, agent, title, ready, sends: false, reason, draft };
}

export function windowPlaybooks(window: WindowRead, hideLindon?: boolean): RecoveryRecipe[] {
  const hide = hideLindon === true;
  const plays: RecoveryRecipe[] = [
    recipe(
      'shoulder-direct-savings',
      'muse',
      'Shoulder-season direct-savings callout',
      true,
      `Standing Muse playbook for ${houseList(hide)}. It does not use a counted booking.`,
      `${SHOULDER_DRAFT}\n\nHouses in this view: ${houseList(hide)}.`,
    ),
  ];

  if (window.status === 'unread' || window.abandoned.status !== 'measured') {
    plays.push(
      recipe(
        'abandoned-quote-24h',
        'apex',
        'Abandoned-quote 24h follow-up',
        false,
        'The abandoned-quote count was not read. This is not a zero.',
        `${ABANDONED_DRAFT}\n\nThe abandoned-quote count was not read, so this draft is not tied to a visit.`,
      ),
    );
  } else if (window.abandoned.quotedNotSent === 0) {
    plays.push(
      recipe(
        'abandoned-quote-24h',
        'apex',
        'Abandoned-quote 24h follow-up',
        false,
        'No abandoned quote was counted in this window.',
        `${ABANDONED_DRAFT}\n\nThis window counted zero abandoned quotes, so there is nobody to follow up from the funnel.`,
      ),
    );
  } else {
    const count = window.abandoned.quotedNotSent;
    plays.push(
      recipe(
        'abandoned-quote-24h',
        'apex',
        'Abandoned-quote 24h follow-up',
        true,
        `${count} counted quote ${count === 1 ? 'visit' : 'visits'} never reached a hold.`,
        `${ABANDONED_DRAFT}\n\nThis window counted ${count} quote ${count === 1 ? 'visit' : 'visits'} that never reached checkout or paid. A person checks the request list before sending anything. The funnel does not store a clock time per person.`,
      ),
    );
  }

  const bottleneck = window.bottleneck;
  if (bottleneck && bottleneck.from === 'view' && bottleneck.to === 'quote') {
    plays.push(
      recipe(
        'view-to-quote',
        'apex',
        'View-to-quote drop',
        true,
        `${formatRate(bottleneck.dropOff)} of counted views did not reach a quote.`,
        `Most counted visits never reached a quote (${formatRate(bottleneck.dropOff)} drop, ${formatCount(bottleneck.lost)} of ${formatCount(bottleneck.fromCount)}). Put the dates, the party size, and the direct-savings line above the fold. This does not change a rate and it does not send a message.`,
      ),
    );
  }
  if (bottleneck && bottleneck.from === 'checkout' && bottleneck.to === 'paid') {
    plays.push(
      recipe(
        'hold-to-paid',
        'muse',
        'Hold-to-paid drop',
        true,
        `${formatRate(bottleneck.dropOff)} of counted holds did not show a paid step.`,
        `Holds are counted and paid stays are behind them (${formatRate(bottleneck.dropOff)} drop, ${formatCount(bottleneck.lost)} of ${formatCount(bottleneck.fromCount)}). A person follows up on the open request. This studio does not charge a card and does not mark anything paid.`,
      ),
    );
  }

  return plays;
}

export function housePlaybooks(counts: CountsRead): RecoveryRecipe[] {
  if (counts.status !== 'measured') return [];
  const plays: RecoveryRecipe[] = [];
  for (const house of counts.houses) {
    if (house.status !== 'measured' || !house.bottleneck || house.bottleneck.dropOff === null) continue;
    const drop = house.bottleneck;
    plays.push(
      recipe(
        `house-${house.house}-${drop.from}-${drop.to}`,
        house.house === 'ranch' ? 'apex' : 'muse',
        `${house.label} drop-off: ${pairLabel(drop.from, drop.to)}`,
        true,
        `${house.label} is the steepest drop in its all-time rows.`,
        `${house.label} all-time rows drop hardest from ${pairLabel(drop.from, drop.to)}: ${formatRate(drop.dropOff)} of the earlier step (${formatCount(drop.lost)} of ${formatCount(drop.fromCount)}). These are row counts, not the 7-day or 30-day visit window. Nothing is sent from this playbook.`,
      ),
    );
  }
  return plays;
}

export type WaterfallBar = {
  step: FunnelStep;
  visits: number | null;
  /** Left edge of every bar. The waterfall shares one axis. */
  x: number;
  y: number;
  height: number;
  barWidth: number;
  drawn: boolean;
  dropLabel: string | null;
};

export type WaterfallLayout = {
  width: number;
  height: number;
  bars: WaterfallBar[];
};

export function layoutFunnelWaterfall(steps: readonly WindowStep[]): WaterfallLayout | null {
  const ordered = FUNNEL_STEPS.map((step) => steps.find((row) => row.step === step) ?? { step, visits: null });
  if (!ordered.some((step) => step.visits !== null && step.visits > 0)) return null;

  let max = 0;
  for (const step of ordered) {
    if (step.visits !== null && step.visits > max) max = step.visits;
  }
  if (!(max > 0)) return null;

  const pairs = stepPairs(ordered.map((step) => ({ step: step.step, count: step.visits })));
  const bars = ordered.map((step, index) => {
    const visits = step.visits;
    let barWidth = 0;
    if (visits !== null && visits > 0) {
      const width = roundPlaces((visits / max) * FUNNEL_BAR_MAX, 2);
      barWidth = width ?? 0;
    }
    const pair = index === 0 ? null : (pairs[index - 1] ?? null);
    const dropLabel = pair
      ? `${formatRate(pair.rate)} continue · ${formatRate(pair.dropOff)} drop`
      : null;
    return {
      step: step.step,
      visits,
      x: TRACK_X,
      y: CHART_TOP + index * ROW,
      height: BAR_H,
      barWidth,
      drawn: visits !== null && visits > 0 && barWidth > 0,
      dropLabel,
    };
  });

  return {
    width: CHART_W,
    height: CHART_TOP + ordered.length * ROW,
    bars,
  };
}

export type AnalyzeFunnelInput = {
  window?: unknown;
  counts?: unknown;
  hideLindon?: boolean;
  assumedDirectStayUsd?: number | null;
};

export type FunnelAnalysis = {
  hideLindon: boolean;
  partnerNote: string | null;
  window: WindowRead;
  counts: CountsRead;
  scenarios: SensitivityScenario[];
  recipes: RecoveryRecipe[];
  houseRecipes: RecoveryRecipe[];
  waterfall: WaterfallLayout | null;
};

function stepVisits(window: WindowRead, step: FunnelStep): number | null {
  if (window.steps === null) return null;
  const found = window.steps.find((row) => row.step === step);
  return found ? found.visits : null;
}

export function analyzeFunnel(input: AnalyzeFunnelInput = {}): FunnelAnalysis {
  const hideLindon = input.hideLindon === true;
  const window = readWindow(input.window);
  const counts = readHouseCounts(input.counts, hideLindon);
  const scenarios = quoteToHoldScenarios(stepVisits(window, 'quote'), stepVisits(window, 'checkout'), input.assumedDirectStayUsd);
  return {
    hideLindon,
    partnerNote: hideLindon
      ? 'Lindon is omitted from per-house totals. The 7- and 30-day windows are not split by house, so those visit counts can still include Lindon.'
      : null,
    window,
    counts,
    scenarios,
    recipes: windowPlaybooks(window, hideLindon),
    houseRecipes: housePlaybooks(counts),
    waterfall: window.steps === null ? null : layoutFunnelWaterfall(window.steps),
  };
}
