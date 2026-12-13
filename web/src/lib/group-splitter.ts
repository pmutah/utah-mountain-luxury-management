/**
 * Cent-exact stay split for a reunion, ski week, or wedding party.
 *
 * The organizer types the quote total, or a page passes one in. This module never looks up a
 * nightly rate and never fills in a price of its own. Shares use Hamilton largest-remainder
 * allocation on integer weights, so whenever every household has a share, those shares add
 * back to the quote total to the penny. A link keeps the worksheet in the address hash.
 * Nothing here is written to a server, and nothing here collects a payment.
 */

export const HASH_KEY = 'ges1';

export const LIMITS = {
  households: 16,
  adults: 24,
  kids: 24,
  bedrooms: 12,
  nights: 31,
  name: 40,
  label: 80,
  /** Sanity ceiling for a typed quote. Not a rate. */
  quoteCents: 50_000_000,
} as const;

export const SPLIT_DISCLAIMER =
  'This is an organizer planning worksheet. Utah Mountain Luxury does not collect split payments on this page.';

export const NO_RATE_LINE =
  'Enter the quote total you were given. No nightly rate is filled in on this worksheet.';

export const SERVER_LINE = 'Nothing on this worksheet is written to a server.';

export const HOUSE_OPTIONS = [
  { id: 'river', label: 'River House' },
  { id: 'ranch', label: 'Ranch House' },
  { id: 'lindon', label: 'Lindon House' },
  { id: 'together', label: 'River + Ranch' },
] as const;

export type SplitHouse = (typeof HOUSE_OPTIONS)[number]['id'];

export const SPLIT_MODES = [
  {
    id: 'equal-households',
    label: 'Equal households',
    detail: 'Every family on the list carries the same share.',
  },
  {
    id: 'by-adults',
    label: 'By adults',
    detail: 'Count adults, then weigh each child at 0, 1/2, or 1.',
  },
  {
    id: 'by-bedrooms-and-nights',
    label: 'Bedrooms × nights',
    detail: 'Families who join for part of the trip are weighted by rooms times nights stayed.',
  },
] as const;

export type SplitMode = (typeof SPLIT_MODES)[number]['id'];

export const KID_WEIGHTS = [
  { weight: 0, label: 'Kids at 0', detail: 'Children do not add to the share.' },
  { weight: 0.5, label: 'Kids at 1/2', detail: 'Each child counts as half an adult.' },
  { weight: 1, label: 'Kids at 1', detail: 'Each child counts the same as an adult.' },
] as const;

export type KidWeight = (typeof KID_WEIGHTS)[number]['weight'];

export type Household = {
  id: string;
  name: string;
  adults: number;
  kids: number;
  bedrooms: number;
  nights: number;
};

export type SplitWorksheet = {
  version: 1;
  house: SplitHouse;
  mode: SplitMode;
  kidWeight: KidWeight;
  /** Cents from the organizer or a live quote prop. Null until one is supplied. */
  totalCents: number | null;
  tripLabel: string;
  households: Household[];
};

export type HouseholdShare = {
  id: string;
  name: string;
  adults: number;
  kids: number;
  bedrooms: number;
  nights: number;
  weightUnits: number;
  weightLabel: string;
  shareCents: number | null;
  moneyLabel: string | null;
};

export type SplitLedger = {
  house: SplitHouse;
  houseLabel: string;
  mode: SplitMode;
  modeLabel: string;
  kidWeight: KidWeight;
  totalCents: number | null;
  totalLabel: string | null;
  shares: HouseholdShare[];
  sumCents: number | null;
  exact: boolean;
  pending: boolean;
  reason: string | null;
  disclaimer: string;
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_INDEX = new Int16Array(128).fill(-1);
for (let index = 0; index < B64.length; index += 1) B64_INDEX[B64.charCodeAt(index)] = index;

export function isSplitHouse(value: unknown): value is SplitHouse {
  return HOUSE_OPTIONS.some((option) => option.id === value);
}

export function isSplitMode(value: unknown): value is SplitMode {
  return SPLIT_MODES.some((option) => option.id === value);
}

export function readKidWeight(value: unknown): KidWeight | null {
  if (value === 0 || value === 0.5 || value === 1) return value;
  return null;
}

/** Integers only. Floats are refused so a dollar amount is never rounded into a fake cent. */
export function readTotalCents(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  if (value < 0 || value > LIMITS.quoteCents) return null;
  return value;
}

export function dollarsToCents(raw: string): number | null {
  const text = raw.trim().replace(/[$,\s]/g, '');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) return null;
  const [whole, frac = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  return readTotalCents(cents);
}

export function centsToInput(cents: number | null): string {
  if (cents === null) return '';
  const abs = Math.abs(cents);
  return `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Builds the dollar string from the integer cents, including a one-cent remainder. */
export function formatCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}$${grouped}.${frac}`;
}

function clipChars(text: string, max: number): string {
  return [...text].slice(0, max).join('');
}

function stripPrivate(text: string): string {
  return text
    .replace(/\$\s?\d[\d,]*(?:\.\d{1,2})?/g, ' ')
    .replace(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-])\d{3}[\s.-]\d{4}/g, ' ')
    .replace(/\bsk_[a-z0-9_]{6,}\b/gi, ' ');
}

export function cleanName(raw: string): string {
  const clipped = clipChars(raw.replace(/[\u0000-\u001f\u007f]/g, ''), 200);
  return clipChars(stripPrivate(clipped).replace(/\s+/g, ' ').trim(), LIMITS.name);
}

export function cleanTripLabel(raw: string): string {
  const clipped = clipChars(raw.replace(/[\u0000-\u001f\u007f]/g, ''), 200);
  return clipChars(stripPrivate(clipped).replace(/\s+/g, ' ').trim(), LIMITS.label);
}

function editLine(raw: string, max: number): string {
  return clipChars(raw.replace(/[\u0000-\u001f\u007f]/g, ''), max);
}

function clampCount(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function validId(id: string): boolean {
  return /^h[1-9]\d{0,3}$/.test(id);
}

export function nextHouseholdId(ids: readonly string[]): string {
  const used = new Set(ids);
  let max = 0;
  for (const id of ids) {
    const match = /^h(\d+)$/.exec(id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  let next = Math.max(1, max + 1);
  while (used.has(`h${next}`) && next < 10000) next += 1;
  if (!used.has(`h${next}`) && next < 10000) return `h${next}`;
  for (let hole = 1; hole < 10000; hole += 1) {
    if (!used.has(`h${hole}`)) return `h${hole}`;
  }
  return 'h1';
}

function countLabel(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

function houseLabel(house: SplitHouse): string {
  return HOUSE_OPTIONS.find((option) => option.id === house)?.label ?? 'River + Ranch';
}

function modeLabel(mode: SplitMode): string {
  return SPLIT_MODES.find((option) => option.id === mode)?.label ?? 'Equal households';
}

export function blankWorksheet(house: SplitHouse = 'together'): SplitWorksheet {
  return {
    version: 1,
    house,
    mode: 'equal-households',
    kidWeight: 0.5,
    totalCents: null,
    tripLabel: '',
    households: [
      { id: 'h1', name: 'Family 1', adults: 2, kids: 0, bedrooms: 1, nights: 0 },
      { id: 'h2', name: 'Family 2', adults: 2, kids: 0, bedrooms: 1, nights: 0 },
    ],
  };
}

export function normalizeWorksheet(input: SplitWorksheet): SplitWorksheet {
  const house = isSplitHouse(input?.house) ? input.house : 'together';
  const mode = isSplitMode(input?.mode) ? input.mode : 'equal-households';
  const kidWeight = readKidWeight(input?.kidWeight) ?? 0.5;
  const totalCents = readTotalCents(input?.totalCents);
  const tripLabel = cleanTripLabel(typeof input?.tripLabel === 'string' ? input.tripLabel : '');
  const source = Array.isArray(input?.households) ? input.households : [];
  const households: Household[] = [];
  const used = new Set<string>();
  for (const row of source) {
    if (households.length >= LIMITS.households) break;
    if (!row || typeof row !== 'object') continue;
    const record = row as Partial<Household>;
    let id = typeof record.id === 'string' ? record.id : '';
    if (!validId(id) || used.has(id)) id = nextHouseholdId([...used]);
    used.add(id);
    households.push({
      id,
      name: cleanName(typeof record.name === 'string' ? record.name : ''),
      adults: clampCount(record.adults, 0, LIMITS.adults, 0),
      kids: clampCount(record.kids, 0, LIMITS.kids, 0),
      bedrooms: clampCount(record.bedrooms, 0, LIMITS.bedrooms, 0),
      nights: clampCount(record.nights, 0, LIMITS.nights, 0),
    });
  }
  return { version: 1, house, mode, kidWeight, totalCents, tripLabel, households };
}

export function withHouse(sheet: SplitWorksheet, house: SplitHouse): SplitWorksheet {
  if (!isSplitHouse(house)) return sheet;
  return { ...sheet, house };
}

export function withMode(sheet: SplitWorksheet, mode: SplitMode): SplitWorksheet {
  if (!isSplitMode(mode)) return sheet;
  return { ...sheet, mode };
}

export function withKidWeight(sheet: SplitWorksheet, kidWeight: KidWeight): SplitWorksheet {
  const next = readKidWeight(kidWeight);
  if (next === null) return sheet;
  return { ...sheet, kidWeight: next };
}

export function withTotalCents(sheet: SplitWorksheet, totalCents: number | null): SplitWorksheet {
  if (totalCents === null) return { ...sheet, totalCents: null };
  const cents = readTotalCents(totalCents);
  if (cents === null) return sheet;
  return { ...sheet, totalCents: cents };
}

export function withTripLabel(sheet: SplitWorksheet, tripLabel: string): SplitWorksheet {
  return { ...sheet, tripLabel: editLine(tripLabel, LIMITS.label) };
}

export function patchHousehold(
  sheet: SplitWorksheet,
  id: string,
  patch: Partial<Pick<Household, 'name' | 'adults' | 'kids' | 'bedrooms' | 'nights'>>,
): SplitWorksheet {
  return {
    ...sheet,
    households: sheet.households.map((household) => {
      if (household.id !== id) return household;
      return {
        ...household,
        name: patch.name === undefined ? household.name : editLine(patch.name, LIMITS.name),
        adults: patch.adults === undefined ? household.adults : clampCount(patch.adults, 0, LIMITS.adults, household.adults),
        kids: patch.kids === undefined ? household.kids : clampCount(patch.kids, 0, LIMITS.kids, household.kids),
        bedrooms:
          patch.bedrooms === undefined
            ? household.bedrooms
            : clampCount(patch.bedrooms, 0, LIMITS.bedrooms, household.bedrooms),
        nights: patch.nights === undefined ? household.nights : clampCount(patch.nights, 0, LIMITS.nights, household.nights),
      };
    }),
  };
}

export function addHousehold(sheet: SplitWorksheet): SplitWorksheet {
  if (sheet.households.length >= LIMITS.households) return sheet;
  const previous = sheet.households[sheet.households.length - 1];
  const household: Household = {
    id: nextHouseholdId(sheet.households.map((row) => row.id)),
    name: `Family ${sheet.households.length + 1}`,
    adults: 2,
    kids: 0,
    bedrooms: previous?.bedrooms ?? 1,
    nights: previous?.nights ?? 0,
  };
  return { ...sheet, households: [...sheet.households, household] };
}

export function removeHousehold(sheet: SplitWorksheet, id: string): SplitWorksheet {
  return { ...sheet, households: sheet.households.filter((household) => household.id !== id) };
}

function kidHalfUnits(weight: KidWeight): 0 | 1 | 2 {
  if (weight === 0) return 0;
  if (weight === 0.5) return 1;
  return 2;
}

function formatPeople(units: number): string {
  if (units % 2 === 0) return String(units / 2);
  return `${Math.floor(units / 2)}.5`;
}

/** Integer weights. Adult mode stores half-person units so a 1/2 kid never needs a float. */
export function householdWeightUnits(household: Household, mode: SplitMode, kidWeight: KidWeight): number {
  if (mode === 'equal-households') return 1;
  if (mode === 'by-adults') return household.adults * 2 + household.kids * kidHalfUnits(kidWeight);
  return household.bedrooms * household.nights;
}

export function weightPhrase(household: Household, mode: SplitMode, kidWeight: KidWeight): string {
  if (mode === 'equal-households') return '1 household';
  if (mode === 'by-bedrooms-and-nights') {
    const units = household.bedrooms * household.nights;
    return `${countLabel(household.bedrooms, 'bedroom')} × ${countLabel(household.nights, 'night')} = ${units}`;
  }
  const units = household.adults * 2 + household.kids * kidHalfUnits(kidWeight);
  return `${countLabel(household.adults, 'adult')}, ${countLabel(household.kids, 'kid')} at ${kidWeight} = ${formatPeople(units)}`;
}

/**
 * Hamilton largest remainder. Extra pennies go to the largest fractional parts.
 * Ties break toward the earlier household so the result is stable.
 * A returned array always sums to `totalCents`. Null means the cents cannot be placed.
 */
export function allocateCents(totalCents: number, weights: readonly number[]): number[] | null {
  if (typeof totalCents !== 'number' || !Number.isSafeInteger(totalCents) || totalCents < 0) return null;
  if (weights.length > LIMITS.households) return null;
  const clean: number[] = [];
  for (const weight of weights) {
    if (typeof weight !== 'number' || !Number.isSafeInteger(weight) || weight < 0) return null;
    clean.push(weight);
  }
  if (totalCents === 0) return clean.map(() => 0);
  const weightSum = clean.reduce((sum, weight) => sum + weight, 0);
  if (!Number.isSafeInteger(weightSum) || weightSum <= 0) return null;

  const total = BigInt(totalCents);
  const denom = BigInt(weightSum);
  const floors: number[] = [];
  const remainders: bigint[] = [];
  for (const weight of clean) {
    const product = total * BigInt(weight);
    const floor = product / denom;
    if (floor > BigInt(Number.MAX_SAFE_INTEGER)) return null;
    floors.push(Number(floor));
    remainders.push(product % denom);
  }

  const shares = floors.slice();
  let left = totalCents - shares.reduce((sum, share) => sum + share, 0);
  const ranked = remainders
    .map((rem, index) => ({ index, rem, weight: clean[index] ?? 0 }))
    .sort((a, b) => {
      if (a.rem === b.rem) return a.index - b.index;
      return a.rem > b.rem ? -1 : 1;
    });
  for (const row of ranked) {
    if (left === 0) break;
    if (row.weight <= 0) continue;
    const current = shares[row.index] ?? 0;
    shares[row.index] = current + 1;
    left -= 1;
  }
  if (left !== 0) return null;
  const sum = shares.reduce((totalShare, share) => totalShare + share, 0);
  if (sum !== totalCents) return null;
  return shares;
}

function displayName(name: string, index: number): string {
  return name.trim() || `Household ${index + 1}`;
}

function unfinished(sheet: SplitWorksheet, shares: HouseholdShare[], reason: string | null, pending: boolean): SplitLedger {
  return {
    house: sheet.house,
    houseLabel: houseLabel(sheet.house),
    mode: sheet.mode,
    modeLabel: modeLabel(sheet.mode),
    kidWeight: sheet.kidWeight,
    totalCents: sheet.totalCents,
    totalLabel: sheet.totalCents === null ? null : formatCents(sheet.totalCents),
    shares,
    sumCents: null,
    exact: false,
    pending,
    reason,
    disclaimer: SPLIT_DISCLAIMER,
  };
}

export function splitWorksheet(input: SplitWorksheet): SplitLedger {
  const sheet = normalizeWorksheet(input);
  const shares: HouseholdShare[] = sheet.households.map((household, index) => {
    const weightUnits = householdWeightUnits(household, sheet.mode, sheet.kidWeight);
    return {
      id: household.id,
      name: displayName(household.name, index),
      adults: household.adults,
      kids: household.kids,
      bedrooms: household.bedrooms,
      nights: household.nights,
      weightUnits,
      weightLabel: weightPhrase(household, sheet.mode, sheet.kidWeight),
      shareCents: null,
      moneyLabel: null,
    };
  });

  if (sheet.totalCents === null) {
    return unfinished(sheet, shares, NO_RATE_LINE, true);
  }

  const allocated = allocateCents(
    sheet.totalCents,
    shares.map((share) => share.weightUnits),
  );
  if (!allocated) {
    const reason =
      shares.length === 0
        ? 'Add a household before the quote can be divided.'
        : 'Shares stay blank until at least one household has a weight above zero.';
    return unfinished(sheet, shares, reason, false);
  }

  const placed = shares.map((share, index) => {
    const shareCents = allocated[index] ?? 0;
    return { ...share, shareCents, moneyLabel: formatCents(shareCents) };
  });
  const sumCents = placed.reduce((sum, share) => sum + (share.shareCents ?? 0), 0);
  if (sumCents !== sheet.totalCents) return unfinished(sheet, shares, 'The shares could not be placed on the penny.', false);

  return {
    house: sheet.house,
    houseLabel: houseLabel(sheet.house),
    mode: sheet.mode,
    modeLabel: modeLabel(sheet.mode),
    kidWeight: sheet.kidWeight,
    totalCents: sheet.totalCents,
    totalLabel: formatCents(sheet.totalCents),
    shares: placed,
    sumCents,
    exact: true,
    pending: false,
    reason: null,
    disclaimer: SPLIT_DISCLAIMER,
  };
}

export function formatSplitLedger(input: SplitWorksheet, shareUrl?: string): string {
  const sheet = normalizeWorksheet(input);
  const ledger = splitWorksheet(sheet);
  const lines = ['Utah Mountain Luxury', 'Family stay split', ledger.houseLabel];
  if (sheet.tripLabel) lines.push(sheet.tripLabel);
  lines.push(`Divided by: ${ledger.modeLabel}`);
  if (ledger.mode === 'by-adults') lines.push(`Kid weight: ${ledger.kidWeight}`);
  lines.push('');
  lines.push(ledger.totalLabel ? `Quote total: ${ledger.totalLabel}` : 'Quote total: not entered');
  lines.push('');
  if (ledger.shares.length === 0) {
    lines.push('No households yet.');
  } else {
    for (const share of ledger.shares) {
      lines.push(
        `${share.name} — ${countLabel(share.adults, 'adult')}, ${countLabel(share.kids, 'kid')}, ${countLabel(share.bedrooms, 'bedroom')}, ${countLabel(share.nights, 'night')}`,
      );
      lines.push(`  Weight: ${share.weightLabel}`);
      lines.push(`  Share: ${share.moneyLabel ?? 'not set'}`);
      lines.push('');
    }
  }
  if (ledger.exact && ledger.totalLabel) lines.push(`These shares add to ${ledger.totalLabel}.`);
  else if (ledger.reason) lines.push(ledger.reason);
  const link = safeLink(shareUrl);
  if (link) {
    lines.push('');
    lines.push(`Worksheet link: ${link}`);
  }
  lines.push('');
  lines.push(SERVER_LINE);
  lines.push(ledger.disclaimer);
  return lines.join('\n');
}

function safeLink(link: string | undefined): string | null {
  if (!link) return null;
  const text = link.trim();
  if (text.startsWith(`#${HASH_KEY}=`) && !/\s/.test(text)) return text;
  if (/^https?:\/\/\S+$/i.test(text) && text.includes(`${HASH_KEY}=`)) return text;
  return null;
}

type WireHousehold = [string, string, number, number, number, number];

type WireSheet = {
  v: 1;
  h: SplitHouse;
  m: SplitMode;
  k: 0 | 1 | 2;
  q: number | null;
  t: string;
  f: WireHousehold[];
};

function kidToCode(weight: KidWeight): 0 | 1 | 2 {
  if (weight === 0) return 0;
  if (weight === 0.5) return 1;
  return 2;
}

function codeToKid(code: unknown): KidWeight | null {
  if (code === 0) return 0;
  if (code === 1) return 0.5;
  if (code === 2) return 1;
  return null;
}

function toWire(sheet: SplitWorksheet): WireSheet {
  return {
    v: 1,
    h: sheet.house,
    m: sheet.mode,
    k: kidToCode(sheet.kidWeight),
    q: sheet.totalCents,
    t: sheet.tripLabel,
    f: sheet.households.map((household) => [
      household.id,
      household.name,
      household.adults,
      household.kids,
      household.bedrooms,
      household.nights,
    ]),
  };
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function parseHousehold(row: unknown, used: Set<string>): Household | null {
  if (!Array.isArray(row) || row.length !== 6) return null;
  const [id, name, adults, kids, bedrooms, nights] = row;
  if (typeof id !== 'string' || !validId(id) || used.has(id)) return null;
  if (typeof name !== 'string' || [...name].length > LIMITS.name) return null;
  if (!inRange(adults, 0, LIMITS.adults)) return null;
  if (!inRange(kids, 0, LIMITS.kids)) return null;
  if (!inRange(bedrooms, 0, LIMITS.bedrooms)) return null;
  if (!inRange(nights, 0, LIMITS.nights)) return null;
  used.add(id);
  return { id, name: cleanName(name), adults, kids, bedrooms, nights };
}

function fromWire(value: unknown): SplitWorksheet | null {
  if (!value || typeof value !== 'object') return null;
  const wire = value as Partial<WireSheet>;
  if (wire.v !== 1 || !isSplitHouse(wire.h) || !isSplitMode(wire.m)) return null;
  const kidWeight = codeToKid(wire.k);
  if (kidWeight === null) return null;
  if (wire.q !== null && readTotalCents(wire.q) === null) return null;
  if (typeof wire.t !== 'string' || [...wire.t].length > LIMITS.label) return null;
  if (!Array.isArray(wire.f) || wire.f.length > LIMITS.households) return null;
  const used = new Set<string>();
  const households: Household[] = [];
  for (const row of wire.f) {
    const household = parseHousehold(row, used);
    if (!household) return null;
    households.push(household);
  }
  return {
    version: 1,
    house: wire.h,
    mode: wire.m,
    kidWeight,
    totalCents: wire.q === null ? null : readTotalCents(wire.q),
    tripLabel: cleanTripLabel(wire.t),
    households,
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index] ?? 0;
    const b = index + 1 < bytes.length ? (bytes[index + 1] ?? 0) : 0;
    const c = index + 2 < bytes.length ? (bytes[index + 2] ?? 0) : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += B64[(triple >> 18) & 63] ?? '';
    out += B64[(triple >> 12) & 63] ?? '';
    if (index + 1 < bytes.length) out += B64[(triple >> 6) & 63] ?? '';
    if (index + 2 < bytes.length) out += B64[triple & 63] ?? '';
  }
  return out;
}

function fromBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) return null;
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of value) {
    const code = char.charCodeAt(0);
    const digit = code < 128 ? (B64_INDEX[code] ?? -1) : -1;
    if (digit < 0) return null;
    buffer = (buffer << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
      buffer &= bits === 0 ? 0 : (1 << bits) - 1;
    }
  }
  if (bits > 0 && (buffer & ((1 << bits) - 1)) !== 0) return null;
  return Uint8Array.from(bytes);
}

function extractPayload(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 12_000) return null;
  let decoded = text;
  if (text.includes('%')) {
    try {
      decoded = decodeURIComponent(text);
    } catch {
      return null;
    }
  }
  const match = decoded.match(/(?:^|[#&?])ges1=([A-Za-z0-9_-]+)/);
  if (!match?.[1] || match[1].length > 8_000) return null;
  return match[1];
}

export function encodeSplitHash(sheet: SplitWorksheet): string | null {
  try {
    const wire = toWire(normalizeWorksheet(sheet));
    const json = JSON.stringify(wire);
    return `#${HASH_KEY}=${toBase64Url(new TextEncoder().encode(json))}`;
  } catch {
    return null;
  }
}

export function decodeSplitHash(raw: string | null | undefined): SplitWorksheet | null {
  try {
    if (raw === null || raw === undefined) return null;
    const payload = extractPayload(raw);
    if (!payload) return null;
    const bytes = fromBase64Url(payload);
    if (!bytes || bytes.length === 0 || bytes.length > 8_000) return null;
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (json.length > 8_000) return null;
    return fromWire(JSON.parse(json) as unknown);
  } catch {
    return null;
  }
}

export function splitShareLink(sheet: SplitWorksheet, href?: string): string | null {
  const hash = encodeSplitHash(sheet);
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
