/**
 * Group consensus and split-pay for a reunion or a ski trip.
 *
 * The roster, the weekend poll, and the share math run in the browser. A link carries the plan in the
 * URL hash. Dollar amounts appear only when a live quote total, in cents, is passed in. Those cents are
 * split with `splitPay` and add back to that total. With no quote, the studio shows exact shares and
 * bedroom points.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`.
 */

import { formatCents, splitPay } from './platform/guest-ops';
import { houseProfile } from './house-catalog';
import { SLEEPS, SLEEPS_TOGETHER, partyFits } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

export const PENDING_QUOTE_LINE = 'Pick live dates to calculate exact per-family dollar shares.';

export const FAMILY_CAP = 8;
export const CANDIDATE_MIN = 2;
export const CANDIDATE_MAX = 4;

/** A passed-in total above this is ignored. It is a sanity ceiling, not a rate. */
const MAX_QUOTE_CENTS = 50_000_000;
const SHARE_BPS = 10_000;

export type StayScope = HouseId | 'together';
export type SplitMethod = 'household' | 'adults' | 'bedrooms';

export const ROOM_TIER_IDS = ['bunk', 'king', 'suite', 'wing'] as const;
export type RoomTierId = (typeof ROOM_TIER_IDS)[number];

export type GroupFamily = {
  id: string;
  name: string;
  adults: number;
  children: number;
  tierId: RoomTierId;
};

export type DateCandidate = {
  id: string;
  label: string;
  checkIn: string;
  checkOut: string;
};

export type GroupVote = {
  familyId: string;
  candidateId: string;
};

export type GroupPlan = {
  version: 1;
  scope: StayScope;
  method: SplitMethod;
  quoteCents: number | null;
  families: GroupFamily[];
  candidates: DateCandidate[];
  votes: GroupVote[];
};

export type RoomTier = {
  id: RoomTierId;
  label: string;
  detail: string;
  bedroomPoints: number;
};

export const SPLIT_METHODS: readonly { id: SplitMethod; label: string; detail: string }[] = [
  { id: 'household', label: 'Equal per family', detail: 'Each household carries the same share.' },
  { id: 'adults', label: 'Weighted by adults', detail: 'Children stay on the roster. The share follows the adults.' },
  {
    id: 'bedrooms',
    label: 'Weighted by bedrooms',
    detail: 'Suite-weighted. A private wing carries more bedroom points than a single king.',
  },
];

export const SCOPE_OPTIONS: readonly { id: StayScope; label: string }[] = [
  { id: 'river', label: 'River House' },
  { id: 'ranch', label: 'Ranch House' },
  { id: 'lindon', label: 'Lindon House' },
  { id: 'together', label: 'Ranch + River' },
];

const TIER_COPY: Record<RoomTierId, { label: string; detail: string }> = {
  bunk: { label: 'Bunk room', detail: 'One bunk room for kids and cousins.' },
  king: { label: 'King suite', detail: 'One king bedroom.' },
  suite: {
    label: 'Family suite',
    detail: 'A suite the listing describes with more than one sleeping place.',
  },
  wing: { label: 'Private wing', detail: 'A whole wing, or the largest bedroom cluster on this stay.' },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const BOOKING_COPY = /book\s+now|instantly\s+book|confirm\s+booking|pay\s+now|we\s+will\s+charge/gi;

export type CapacityReport = {
  ok: boolean;
  scope: StayScope;
  capacity: number;
  guests: number;
  adults: number;
  children: number;
  reason: string | null;
  reasons: string[];
  line: string;
};

export type RosterRow = {
  id: string;
  name: string;
  rosterLine: string;
  adults: number;
  children: number;
  guests: number;
  tierId: RoomTierId;
  tierLabel: string;
  bedroomPoints: number;
};

export type FamilyShare = {
  familyId: string;
  name: string;
  rosterLine: string;
  adults: number;
  children: number;
  guests: number;
  tierId: RoomTierId;
  tierLabel: string;
  bedroomPoints: number;
  weight: number;
  weightPhrase: string;
  shareBps: number;
  percentLabel: string;
  cents: number | null;
  moneyLabel: string | null;
};

export type SplitResult = {
  method: SplitMethod;
  methodLabel: string;
  quoteCents: number | null;
  totalLabel: string | null;
  shares: FamilyShare[];
  balanced: boolean;
  line: string;
};

export type PollRow = {
  id: string;
  label: string;
  checkIn: string;
  checkOut: string;
  open: boolean;
  familyVotes: number;
  adultVotes: number;
  guestVotes: number;
  voterNames: string[];
};

export type Consensus = {
  tallies: PollRow[];
  winner: PollRow | null;
  tied: boolean;
  waiting: string[];
  votedFamilies: number;
};

export type WinningDates = {
  scope: StayScope;
  candidateId: string;
  label: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  adults: number;
  children: number;
  tied: boolean;
};

export function stayCapacity(scope: StayScope): number {
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function capacityLine(scope: StayScope): string {
  if (scope === 'together') return `Ranch and River together sleep ${SLEEPS_TOGETHER}.`;
  const label = scope === 'river' ? 'The River House' : scope === 'ranch' ? 'The Ranch House' : 'The Lindon House';
  return `${label} sleeps ${SLEEPS[scope]}.`;
}

export function readQuoteCents(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > MAX_QUOTE_CENTS) return null;
  return value;
}

export function createId(prefix: 'f' | 'd'): string {
  const uuid = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const body = uuid.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 8);
  return `${prefix}-${body || 'plan'}`;
}

function isTier(value: string): value is RoomTierId {
  return (ROOM_TIER_IDS as readonly string[]).includes(value);
}

function isScope(value: string): value is StayScope {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

function isMethod(value: string): value is SplitMethod {
  return value === 'household' || value === 'adults' || value === 'bedrooms';
}

function validId(value: string): boolean {
  return /^[a-z][a-z0-9-]{0,23}$/.test(value);
}

export function cleanName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f$]/g, ' ')
    .replace(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g, '')
    .replace(BOOKING_COPY, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

function cleanLabel(raw: string): string {
  return cleanName(raw).slice(0, 48);
}

function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function candidateOpen(candidate: Pick<DateCandidate, 'checkIn' | 'checkOut'>): boolean {
  return isIsoDate(candidate.checkIn) && isIsoDate(candidate.checkOut) && candidate.checkOut > candidate.checkIn;
}

export function rangeLabel(checkIn: string, checkOut: string): string {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) return 'Weekend';
  const [startYear, startMonth, startDay] = checkIn.split('-').map(Number);
  const [endYear, endMonth, endDay] = checkOut.split('-').map(Number);
  const startName = MONTHS[(startMonth ?? 1) - 1] ?? 'Jan';
  const endName = MONTHS[(endMonth ?? 1) - 1] ?? 'Jan';
  if (startYear === endYear && startMonth === endMonth) return `${startName} ${startDay}–${endDay}, ${startYear}`;
  if (startYear === endYear) return `${startName} ${startDay}–${endName} ${endDay}, ${startYear}`;
  return `${startName} ${startDay}, ${startYear}–${endName} ${endDay}, ${endYear}`;
}

export function candidateTitle(candidate: DateCandidate): string {
  return cleanLabel(candidate.label) || (candidateOpen(candidate) ? rangeLabel(candidate.checkIn, candidate.checkOut) : 'Weekend');
}

function sleepingPlaces(beds: string): number {
  const numbered = [...beds.matchAll(/\b(\d+)\s+(?:king|queen|twin|full|bunk|sofa|futon|single)s?\b/gi)];
  if (numbered.length > 0) return numbered.reduce((sum, match) => sum + Number(match[1]), 0);
  const words = beds.match(/\b(?:king|queen|twin|bunk|sofa|futon|single)s?\b/gi);
  return Math.max(1, words?.length ?? 1);
}

/** Family-suite points come from the published downstairs suite, which names two sleeping places. */
function suiteBedroomPoints(): number {
  const suite = houseProfile('lindon').rooms.find((room) => /suite/i.test(room.name));
  return Math.max(1, suite ? sleepingPlaces(suite.beds) : 1);
}

function clusterCount(house: HouseId): number {
  return houseProfile(house).rooms.filter((room) => {
    if (/bath|whole house/i.test(room.name)) return false;
    return /lower|detached/i.test(room.where);
  }).length;
}

function lindonWingPoints(): number {
  const rooms = houseProfile('lindon').rooms.filter((room) => !/bath/i.test(room.name) && /lower/i.test(room.where));
  if (rooms.length === 1) return Math.max(1, sleepingPlaces(rooms[0]!.beds));
  return Math.max(1, rooms.length);
}

function wingBedroomPoints(scope: StayScope): number {
  const riverWing = Math.max(1, ...RIVER_UNIT_DETAIL.map((unit) => unit.bedrooms));
  if (scope === 'river') return riverWing;
  if (scope === 'ranch') return Math.max(1, clusterCount('ranch'));
  if (scope === 'lindon') return lindonWingPoints();
  return Math.max(riverWing, clusterCount('ranch'));
}

export function bedroomPointsFor(tier: RoomTierId, scope: StayScope): number {
  if (tier === 'bunk' || tier === 'king') return 1;
  if (tier === 'suite') return suiteBedroomPoints();
  return wingBedroomPoints(scope);
}

export function roomTiers(scope: StayScope): RoomTier[] {
  return ROOM_TIER_IDS.map((id) => ({
    id,
    label: TIER_COPY[id].label,
    detail: TIER_COPY[id].detail,
    bedroomPoints: bedroomPointsFor(id, scope),
  }));
}

export function familyLine(family: { name: string; adults: number; children: number }): string {
  const name = family.name.trim() || 'Family';
  const adults = `${family.adults} ${family.adults === 1 ? 'adult' : 'adults'}`;
  if (family.children <= 0) return `${name} — ${adults}`;
  const kids = `${family.children} ${family.children === 1 ? 'kid' : 'kids'}`;
  return `${name} — ${adults}, ${kids}`;
}

export function blankPlan(scope: StayScope = 'together'): GroupPlan {
  return {
    version: 1,
    scope,
    method: 'household',
    quoteCents: null,
    families: [
      { id: createId('f'), name: '', adults: 2, children: 0, tierId: 'king' },
      { id: createId('f'), name: '', adults: 2, children: 0, tierId: 'king' },
    ],
    candidates: [
      { id: createId('d'), label: 'Weekend A', checkIn: '', checkOut: '' },
      { id: createId('d'), label: 'Weekend B', checkIn: '', checkOut: '' },
    ],
    votes: [],
  };
}

export function setStayScope(plan: GroupPlan, scope: StayScope): GroupPlan {
  if (!isScope(scope) || plan.scope === scope) return plan;
  return { ...plan, scope };
}

export function setSplitMethod(plan: GroupPlan, method: SplitMethod): GroupPlan {
  if (!isMethod(method) || plan.method === method) return plan;
  return { ...plan, method };
}

export function setQuoteCents(plan: GroupPlan, quoteCents: number | null): GroupPlan {
  const next = readQuoteCents(quoteCents);
  if (plan.quoteCents === next) return plan;
  return { ...plan, quoteCents: next };
}

export function addFamily(plan: GroupPlan, partial: Partial<GroupFamily> = {}): GroupPlan {
  if (plan.families.length >= FAMILY_CAP) return plan;
  const id = partial.id && validId(partial.id) && !plan.families.some((family) => family.id === partial.id) ? partial.id : createId('f');
  const tierId = partial.tierId && isTier(partial.tierId) ? partial.tierId : 'king';
  return {
    ...plan,
    families: [
      ...plan.families,
      {
        id,
        name: partial.name ?? '',
        adults: Number.isInteger(partial.adults) ? (partial.adults as number) : 2,
        children: Number.isInteger(partial.children) ? (partial.children as number) : 0,
        tierId,
      },
    ],
  };
}

export function removeFamily(plan: GroupPlan, id: string): GroupPlan {
  if (plan.families.length <= 1) return plan;
  if (!plan.families.some((family) => family.id === id)) return plan;
  return {
    ...plan,
    families: plan.families.filter((family) => family.id !== id),
    votes: plan.votes.filter((vote) => vote.familyId !== id),
  };
}

export function patchFamily(
  plan: GroupPlan,
  id: string,
  patch: Partial<Pick<GroupFamily, 'name' | 'adults' | 'children' | 'tierId'>>,
): GroupPlan {
  const current = plan.families.find((family) => family.id === id);
  if (!current) return plan;
  const next: GroupFamily = {
    ...current,
    name: patch.name === undefined ? current.name : patch.name,
    adults: patch.adults === undefined ? current.adults : patch.adults,
    children: patch.children === undefined ? current.children : patch.children,
    tierId: patch.tierId && isTier(patch.tierId) ? patch.tierId : current.tierId,
  };
  if (next.name === current.name && next.adults === current.adults && next.children === current.children && next.tierId === current.tierId) {
    return plan;
  }
  return { ...plan, families: plan.families.map((family) => (family.id === id ? next : family)) };
}

export function addCandidate(plan: GroupPlan, partial: Partial<DateCandidate> = {}): GroupPlan {
  if (plan.candidates.length >= CANDIDATE_MAX) return plan;
  const id = partial.id && validId(partial.id) && !plan.candidates.some((candidate) => candidate.id === partial.id) ? partial.id : createId('d');
  return {
    ...plan,
    candidates: [
      ...plan.candidates,
      {
        id,
        label: partial.label ?? '',
        checkIn: partial.checkIn ?? '',
        checkOut: partial.checkOut ?? '',
      },
    ],
  };
}

export function removeCandidate(plan: GroupPlan, id: string): GroupPlan {
  if (plan.candidates.length <= CANDIDATE_MIN) return plan;
  if (!plan.candidates.some((candidate) => candidate.id === id)) return plan;
  return {
    ...plan,
    candidates: plan.candidates.filter((candidate) => candidate.id !== id),
    votes: plan.votes.filter((vote) => vote.candidateId !== id),
  };
}

export function patchCandidate(
  plan: GroupPlan,
  id: string,
  patch: Partial<Pick<DateCandidate, 'label' | 'checkIn' | 'checkOut'>>,
): GroupPlan {
  const current = plan.candidates.find((candidate) => candidate.id === id);
  if (!current) return plan;
  const next: DateCandidate = {
    ...current,
    label: patch.label === undefined ? current.label : patch.label,
    checkIn: patch.checkIn === undefined ? current.checkIn : patch.checkIn,
    checkOut: patch.checkOut === undefined ? current.checkOut : patch.checkOut,
  };
  if (next.label === current.label && next.checkIn === current.checkIn && next.checkOut === current.checkOut) return plan;
  return { ...plan, candidates: plan.candidates.map((candidate) => (candidate.id === id ? next : candidate)) };
}

export function castVote(plan: GroupPlan, input: { familyId: string; candidateId: string; tierId?: RoomTierId }): GroupPlan {
  if (!plan.families.some((family) => family.id === input.familyId)) return plan;
  if (!plan.candidates.some((candidate) => candidate.id === input.candidateId)) return plan;
  const tierId = input.tierId && isTier(input.tierId) ? input.tierId : undefined;
  const families = tierId
    ? plan.families.map((family) => (family.id === input.familyId ? { ...family, tierId } : family))
    : plan.families;
  const votes = plan.votes.filter((vote) => vote.familyId !== input.familyId);
  votes.push({ familyId: input.familyId, candidateId: input.candidateId });
  return { ...plan, families, votes };
}

export function assessCapacity(input: { scope: StayScope; families: readonly GroupFamily[] }): CapacityReport {
  const capacity = stayCapacity(input.scope);
  const reasons: string[] = [];
  if (input.families.length === 0) reasons.push('Name at least one family.');
  let adults = 0;
  let children = 0;
  let countsOk = input.families.length > 0;
  for (const [index, family] of input.families.entries()) {
    const name = cleanName(family.name) || `Family ${index + 1}`;
    if (!Number.isInteger(family.adults) || family.adults < 1) {
      reasons.push(`Add an adult for ${name}.`);
      countsOk = false;
    } else {
      adults += family.adults;
    }
    if (!Number.isInteger(family.children) || family.children < 0) {
      reasons.push(`Check the child count for ${name}.`);
      countsOk = false;
    } else {
      children += family.children;
    }
  }
  const guests = adults + children;
  if (countsOk && input.families.length > 0) {
    if (input.scope === 'together') {
      if (guests > SLEEPS_TOGETHER) reasons.push(capacityLine('together'));
    } else {
      const fit = partyFits(input.scope, guests, children);
      if (!fit.ok && fit.reason) reasons.push(fit.reason);
    }
  }
  const line = capacityLine(input.scope);
  return {
    ok: reasons.length === 0,
    scope: input.scope,
    capacity,
    guests,
    adults,
    children,
    reason: reasons[0] ?? null,
    reasons,
    line,
  };
}

export function buildRoster(plan: { scope: StayScope; families: readonly GroupFamily[] }): {
  families: RosterRow[];
  adults: number;
  children: number;
  guests: number;
} {
  const families = plan.families.map((family, index) => {
    const name = cleanName(family.name) || `Family ${index + 1}`;
    const adults = Number.isInteger(family.adults) && family.adults > 0 ? family.adults : 0;
    const children = Number.isInteger(family.children) && family.children > 0 ? family.children : 0;
    const tierId = isTier(family.tierId) ? family.tierId : 'king';
    return {
      id: family.id,
      name,
      rosterLine: familyLine({ name, adults, children }),
      adults,
      children,
      guests: adults + children,
      tierId,
      tierLabel: TIER_COPY[tierId].label,
      bedroomPoints: bedroomPointsFor(tierId, plan.scope),
    };
  });
  return {
    families,
    adults: families.reduce((sum, row) => sum + row.adults, 0),
    children: families.reduce((sum, row) => sum + row.children, 0),
    guests: families.reduce((sum, row) => sum + row.guests, 0),
  };
}

function cappedWeight(weight: number): number {
  if (!Number.isInteger(weight) || weight <= 0) return 0;
  return Math.min(weight, SLEEPS_TOGETHER);
}

function methodMeta(method: SplitMethod): { label: string; detail: string } {
  return SPLIT_METHODS.find((item) => item.id === method) ?? SPLIT_METHODS[0]!;
}

function weightsFor(method: SplitMethod, rows: readonly RosterRow[]): number[] {
  if (method === 'household') return rows.map(() => 1);
  if (method === 'adults') return rows.map((row) => cappedWeight(row.adults));
  return rows.map((row) => cappedWeight(row.bedroomPoints));
}

function weightPhrase(method: SplitMethod, weight: number, total: number): string {
  if (method === 'household') return `${weight} of ${total} ${total === 1 ? 'family' : 'families'}`;
  if (method === 'adults') return `${weight} of ${total} ${total === 1 ? 'adult' : 'adults'}`;
  return `${weight} of ${total} bedroom ${total === 1 ? 'point' : 'points'}`;
}

export function formatPercentBps(bps: number): string {
  const safe = Number.isInteger(bps) ? Math.max(0, bps) : 0;
  const whole = Math.floor(safe / 100);
  const frac = safe % 100;
  if (frac === 0) return `${whole}%`;
  if (frac % 10 === 0) return `${whole}.${frac / 10}%`;
  return `${whole}.${String(frac).padStart(2, '0')}%`;
}

function allocateExact(total: number, weights: number[]): number[] {
  if (total <= 0 || weights.length === 0) return weights.map(() => 0);
  const sum = weights.reduce((acc, weight) => acc + Math.max(0, weight), 0);
  if (sum <= 0) return weights.map(() => 0);
  const exact = weights.map((weight) => (total * Math.max(0, weight)) / sum);
  const floors = exact.map((value) => Math.floor(value));
  let leftover = total - floors.reduce((acc, value) => acc + value, 0);
  const order = exact
    .map((value, index) => ({ index, frac: value - (floors[index] ?? 0) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  for (const row of order) {
    if (leftover <= 0) break;
    floors[row.index] = (floors[row.index] ?? 0) + 1;
    leftover -= 1;
  }
  return floors;
}

function dollarsToCents(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const [whole, frac = '00'] = amount.toFixed(2).split('.');
  return Number(whole) * 100 + Number(frac);
}

function sumNumbers(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

/**
 * One slot per weight point, then `splitPay`. Leftover cents land on the earliest slots, which is the
 * same rule `splitPay` uses for names. The integers are what get returned when the dollar conversion
 * does not add back to the quote.
 */
function quoteShares(quoteCents: number, weights: number[]): number[] | null {
  const slots: string[] = [];
  const order: number[] = [];
  weights.forEach((weight, index) => {
    const count = cappedWeight(weight);
    for (let step = 0; step < count; step += 1) {
      slots.push(String(index));
      order.push(index);
    }
  });
  if (slots.length === 0) return null;
  const parts = splitPay(quoteCents / 100, slots);
  const fromPay = weights.map(() => 0);
  for (const part of parts) {
    const slot = Number(part.name);
    if (!Number.isInteger(slot) || slot < 0 || slot >= fromPay.length) continue;
    fromPay[slot] += dollarsToCents(part.amount);
  }
  if (sumNumbers(fromPay) === quoteCents) return fromPay;
  const repaired = weights.map(() => 0);
  const base = Math.floor(quoteCents / slots.length);
  let extra = quoteCents - base * slots.length;
  for (const index of order) {
    repaired[index] += base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
  }
  return repaired;
}

export function splitGroup(plan: {
  families: readonly GroupFamily[];
  method: SplitMethod;
  scope: StayScope;
  quoteCents?: number | null;
}): SplitResult {
  const roster = buildRoster(plan);
  const meta = methodMeta(plan.method);
  const used = weightsFor(plan.method, roster.families);
  const totalWeight = sumNumbers(used);
  const quote = readQuoteCents(plan.quoteCents);
  const cents = quote === null ? null : quoteShares(quote, used);
  const bpsWeights = cents ?? used;
  const shareBps = allocateExact(SHARE_BPS, bpsWeights);
  const bpsSum = sumNumbers(shareBps);
  const centSum = cents ? sumNumbers(cents) : 0;
  const balanced = quote === null ? roster.families.length === 0 || bpsSum === SHARE_BPS : cents !== null && centSum === quote;
  const line =
    quote === null
      ? PENDING_QUOTE_LINE
      : cents === null
        ? 'Add a family with a share before splitting the live quote.'
        : 'Per-family cents add back to the live quote.';
  return {
    method: plan.method,
    methodLabel: meta.label,
    quoteCents: quote,
    totalLabel: quote === null ? null : formatCents(quote / 100),
    balanced,
    line,
    shares: roster.families.map((row, index) => {
      const weight = used[index] ?? 0;
      const rowCents = cents ? (cents[index] ?? 0) : null;
      return {
        familyId: row.id,
        name: row.name,
        rosterLine: row.rosterLine,
        adults: row.adults,
        children: row.children,
        guests: row.guests,
        tierId: row.tierId,
        tierLabel: row.tierLabel,
        bedroomPoints: row.bedroomPoints,
        weight,
        weightPhrase: weightPhrase(plan.method, weight, totalWeight),
        shareBps: shareBps[index] ?? 0,
        percentLabel: formatPercentBps(shareBps[index] ?? 0),
        cents: rowCents,
        moneyLabel: rowCents === null ? null : formatCents(rowCents / 100),
      };
    }),
  };
}

export function tallyGroup(plan: Pick<GroupPlan, 'scope' | 'families' | 'candidates' | 'votes'>): Consensus {
  const roster = buildRoster(plan);
  const byId = new Map(roster.families.map((row) => [row.id, row]));
  const lastVote = new Map<string, GroupVote>();
  for (const vote of plan.votes) {
    if (!byId.has(vote.familyId)) continue;
    if (!plan.candidates.some((candidate) => candidate.id === vote.candidateId)) continue;
    lastVote.set(vote.familyId, vote);
  }
  const tallies: PollRow[] = plan.candidates.map((candidate) => {
    const open = candidateOpen(candidate);
    const voters = open ? roster.families.filter((row) => lastVote.get(row.id)?.candidateId === candidate.id) : [];
    return {
      id: candidate.id,
      label: candidateTitle(candidate),
      checkIn: candidate.checkIn,
      checkOut: candidate.checkOut,
      open,
      familyVotes: voters.length,
      adultVotes: voters.reduce((sum, row) => sum + row.adults, 0),
      guestVotes: voters.reduce((sum, row) => sum + row.guests, 0),
      voterNames: voters.map((row) => row.name),
    };
  });
  const ranked = tallies
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => row.open)
    .sort((a, b) => b.row.familyVotes - a.row.familyVotes || b.row.adultVotes - a.row.adultVotes || a.index - b.index);
  const top = ranked[0];
  const winner = top && top.row.familyVotes > 0 ? top.row : null;
  const tied = Boolean(
    winner &&
      ranked.filter((item) => item.row.familyVotes === winner.familyVotes && item.row.adultVotes === winner.adultVotes && item.row.familyVotes > 0)
        .length > 1,
  );
  const waiting = roster.families
    .filter((row) => {
      const vote = lastVote.get(row.id);
      if (!vote) return true;
      const candidate = plan.candidates.find((item) => item.id === vote.candidateId);
      return !candidate || !candidateOpen(candidate);
    })
    .map((row) => row.name);
  return { tallies, winner, tied, waiting, votedFamilies: roster.families.length - waiting.length };
}

export function winningDates(plan: GroupPlan): WinningDates | null {
  const poll = tallyGroup(plan);
  if (!poll.winner?.open) return null;
  const capacity = assessCapacity(plan);
  return {
    scope: plan.scope,
    candidateId: poll.winner.id,
    label: poll.winner.label,
    checkIn: poll.winner.checkIn,
    checkOut: poll.winner.checkOut,
    guests: capacity.guests,
    adults: capacity.adults,
    children: capacity.children,
    tied: poll.tied,
  };
}

function plural(count: number, singular: string, pluralLabel: string): string {
  return `${count} ${count === 1 ? singular : pluralLabel}`;
}

export function formatGroupChat(plan: GroupPlan, shareUrl?: string): string {
  const capacity = assessCapacity(plan);
  const roster = buildRoster(plan);
  const split = splitGroup(plan);
  const poll = tallyGroup(plan);
  const lines: string[] = [
    'Utah Mountain Luxury — group vote',
    '',
    capacity.line,
    `${plural(roster.families.length, 'family', 'families')} · ${plural(capacity.guests, 'overnight guest', 'overnight guests')} · ${plural(capacity.adults, 'adult', 'adults')} · ${plural(capacity.children, 'kid', 'kids')}.`,
  ];
  for (const reason of capacity.reasons) {
    if (reason !== capacity.line) lines.push(reason);
  }
  lines.push('', `Split: ${split.methodLabel}`);
  if (split.totalLabel) lines.push(`Live quote ${split.totalLabel}.`);
  for (const share of split.shares) {
    const money = share.moneyLabel ? ` — ${share.moneyLabel}` : '';
    lines.push(`${share.rosterLine} — ${share.tierLabel} — ${share.weightPhrase} — ${share.percentLabel}${money}`);
  }
  lines.push('', 'Weekends');
  if (poll.tallies.length === 0) {
    lines.push('No weekends on the poll yet.');
  } else {
    for (const row of poll.tallies) {
      if (!row.open) {
        lines.push(`${row.label} — add check-in and checkout.`);
        continue;
      }
      const flag = poll.winner?.id === row.id ? (poll.tied ? ' — tied, listed first' : ' — leading') : '';
      const who = row.voterNames.length > 0 ? ` — ${row.voterNames.join(', ')}` : '';
      lines.push(`${row.label} — ${row.checkIn} to ${row.checkOut} — ${plural(row.familyVotes, 'family', 'families')}${flag}${who}`);
    }
  }
  if (poll.waiting.length > 0) lines.push(`Still voting: ${poll.waiting.join(', ')}.`);
  if (poll.winner) {
    lines.push('', `Winning weekend: ${poll.winner.label}, ${poll.winner.checkIn} to ${poll.winner.checkOut}.`);
    if (poll.tied) lines.push('Votes are tied. The earlier weekend is listed first.');
  } else {
    lines.push('', 'No weekend has a vote yet.');
  }
  lines.push('', split.line);
  if (shareUrl) lines.push('', shareUrl);
  lines.push('', 'This note does not hold the dates.');
  return lines.join('\n');
}

type WireFamily = { i: string; n: string; a: number; c: number; t: RoomTierId };
type WireDate = { i: string; l: string; cin: string; cout: string };
type WireVote = { f: string; d: string };
type WirePlan = {
  v: 1;
  s: StayScope;
  m: SplitMethod;
  q: number | null;
  f: WireFamily[];
  d: WireDate[];
  u: WireVote[];
};

function toWire(plan: GroupPlan): WirePlan | null {
  if (!isScope(plan.scope) || !isMethod(plan.method)) return null;
  if (plan.families.length < 1 || plan.families.length > FAMILY_CAP) return null;
  if (plan.candidates.length < CANDIDATE_MIN || plan.candidates.length > CANDIDATE_MAX) return null;
  const familyIds = new Set<string>();
  const families: WireFamily[] = [];
  for (const family of plan.families) {
    if (!validId(family.id) || familyIds.has(family.id)) return null;
    const name = cleanName(family.name);
    if (!name || !isTier(family.tierId)) return null;
    if (!Number.isInteger(family.adults) || family.adults < 1 || family.adults > SLEEPS_TOGETHER) return null;
    if (!Number.isInteger(family.children) || family.children < 0 || family.children > SLEEPS_TOGETHER) return null;
    familyIds.add(family.id);
    families.push({ i: family.id, n: name, a: family.adults, c: family.children, t: family.tierId });
  }
  const candidateIds = new Set<string>();
  const dates: WireDate[] = [];
  for (const candidate of plan.candidates) {
    if (!validId(candidate.id) || candidateIds.has(candidate.id) || !candidateOpen(candidate)) return null;
    candidateIds.add(candidate.id);
    dates.push({
      i: candidate.id,
      l: cleanLabel(candidate.label) || rangeLabel(candidate.checkIn, candidate.checkOut),
      cin: candidate.checkIn,
      cout: candidate.checkOut,
    });
  }
  const last = new Map<string, GroupVote>();
  for (const vote of plan.votes) {
    if (!familyIds.has(vote.familyId) || !candidateIds.has(vote.candidateId)) continue;
    last.set(vote.familyId, vote);
  }
  const votes: WireVote[] = [];
  for (const family of families) {
    const vote = last.get(family.i);
    if (vote) votes.push({ f: vote.familyId, d: vote.candidateId });
  }
  const quote = plan.quoteCents === null || plan.quoteCents === undefined ? null : readQuoteCents(plan.quoteCents);
  if (plan.quoteCents !== null && plan.quoteCents !== undefined && quote === null) return null;
  return { v: 1, s: plan.scope, m: plan.method, q: quote, f: families, d: dates, u: votes };
}

function fromWire(value: unknown): GroupPlan | null {
  if (!value || typeof value !== 'object') return null;
  const wire = value as Partial<WirePlan>;
  if (wire.v !== 1 || typeof wire.s !== 'string' || !isScope(wire.s)) return null;
  if (typeof wire.m !== 'string' || !isMethod(wire.m)) return null;
  if (wire.q !== null && wire.q !== undefined && readQuoteCents(wire.q) === null) return null;
  if (!Array.isArray(wire.f) || !Array.isArray(wire.d)) return null;
  if (wire.f.length < 1 || wire.f.length > FAMILY_CAP) return null;
  if (wire.d.length < CANDIDATE_MIN || wire.d.length > CANDIDATE_MAX) return null;
  const families: GroupFamily[] = [];
  const familyIds = new Set<string>();
  for (const row of wire.f) {
    if (!row || typeof row !== 'object') return null;
    const item = row as Partial<WireFamily>;
    if (typeof item.i !== 'string' || !validId(item.i) || familyIds.has(item.i)) return null;
    if (typeof item.n !== 'string' || typeof item.t !== 'string' || !isTier(item.t)) return null;
    const name = cleanName(item.n);
    if (!name) return null;
    if (typeof item.a !== 'number' || !Number.isInteger(item.a) || item.a < 1 || item.a > SLEEPS_TOGETHER) return null;
    if (typeof item.c !== 'number' || !Number.isInteger(item.c) || item.c < 0 || item.c > SLEEPS_TOGETHER) return null;
    familyIds.add(item.i);
    families.push({ id: item.i, name, adults: item.a, children: item.c, tierId: item.t });
  }
  const candidates: DateCandidate[] = [];
  const candidateIds = new Set<string>();
  for (const row of wire.d) {
    if (!row || typeof row !== 'object') return null;
    const item = row as Partial<WireDate>;
    if (typeof item.i !== 'string' || !validId(item.i) || candidateIds.has(item.i)) return null;
    if (typeof item.cin !== 'string' || typeof item.cout !== 'string' || !candidateOpen({ checkIn: item.cin, checkOut: item.cout })) {
      return null;
    }
    candidateIds.add(item.i);
    const label = cleanLabel(typeof item.l === 'string' ? item.l : '') || rangeLabel(item.cin, item.cout);
    candidates.push({ id: item.i, label, checkIn: item.cin, checkOut: item.cout });
  }
  const votes: GroupVote[] = [];
  const seen = new Set<string>();
  const voteRows = Array.isArray(wire.u) ? wire.u : [];
  for (const row of voteRows) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Partial<WireVote>;
    if (typeof item.f !== 'string' || typeof item.d !== 'string') continue;
    if (!familyIds.has(item.f) || !candidateIds.has(item.d) || seen.has(item.f)) continue;
    seen.add(item.f);
    votes.push({ familyId: item.f, candidateId: item.d });
  }
  const ordered: GroupVote[] = [];
  for (const family of families) {
    const vote = votes.find((item) => item.familyId === family.id);
    if (vote) ordered.push(vote);
  }
  return {
    version: 1,
    scope: wire.s,
    method: wire.m,
    quoteCents: wire.q == null ? null : readQuoteCents(wire.q),
    families,
    candidates,
    votes: ordered,
  };
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const pad = value.length % 4 === 0 ? '' : '='.repeat(4 - (value.length % 4));
  try {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function extractPayload(raw: string): string {
  let text = raw.trim();
  if (!text) return '';
  try {
    text = decodeURIComponent(text);
  } catch {
    // A broken escape stays as typed.
  }
  const hashAt = text.indexOf('#');
  const scope = hashAt >= 0 ? text.slice(hashAt) : text;
  const match = scope.match(/group=([A-Za-z0-9_-]+)/);
  if (match?.[1]) return match[1];
  const bare = scope.replace(/^#/, '');
  return /^[A-Za-z0-9_-]+$/.test(bare) ? bare : '';
}

export function encodeGroupPlan(plan: GroupPlan): string | null {
  const wire = toWire(plan);
  if (!wire) return null;
  return toBase64Url(JSON.stringify(wire));
}

export function decodeGroupPlan(raw: string | null | undefined): GroupPlan | null {
  if (!raw || raw.length > 20000) return null;
  const payload = extractPayload(raw);
  if (!payload || payload.length > 8000) return null;
  const json = fromBase64Url(payload);
  if (!json) return null;
  try {
    return fromWire(JSON.parse(json) as unknown);
  } catch {
    return null;
  }
}

export function groupShareHash(plan: GroupPlan): string | null {
  const payload = encodeGroupPlan(plan);
  if (!payload) return null;
  return `#group=${payload}`;
}

export function groupShareLink(plan: GroupPlan, href?: string): string | null {
  const hash = groupShareHash(plan);
  if (!hash) return null;
  if (!href) return hash;
  try {
    const url = new URL(href);
    url.hash = hash.slice(1);
    return url.toString();
  } catch {
    return hash;
  }
}
