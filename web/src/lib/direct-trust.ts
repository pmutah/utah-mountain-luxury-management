/**
 * Direct booking on Utah Mountain Luxury, compared with Airbnb and VRBO.
 *
 * A dollar figure appears only when a live direct quote is supplied, and then
 * only as a labeled illustration of the published host platform-fee basis points
 * on that guest quote. A direct stay has no platform fee. The guest service fee
 * is named and is not priced here.
 *
 * Sleep counts, wing layouts, clocks, house rules, and returning-guest
 * privileges are read from the published modules. Nothing here confirms a stay.
 */

import { AIRBNB_FEE_BPS, AIRBNB_KEEP_BPS, VRBO_FEE_BPS, VRBO_KEEP_BPS } from './direct-attribution';
import { houseFacts, houseProfile } from './house-catalog';
import { houseRules, petRule, quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL, type RiverUnit } from './river-units';
import {
  ALUMNI_TIERS,
  HONESTY_LINE,
  houseDisplayName,
  recognizeAlumni,
  togetherLine,
  type PrivilegeId,
} from './vip-loyalty';

export const TRUST_PILLAR_IDS = [
  'guest-fee',
  'hold',
  'host-team',
  'flexibility',
  'returning-club',
  'stewardship',
] as const;

export type TrustPillarId = (typeof TRUST_PILLAR_IDS)[number];
export type TrustScope = HouseId | 'together';

/** One million dollars in cents. Larger inputs are not illustrated. */
export const MAX_ILLUSTRATIVE_QUOTE_CENTS = 100_000_000;

export const DIRECT_TRUST_CTA = 'Check open dates · Hold with no card';

const BASIS_POINT_SCALE = 10_000;

const PILLAR_TITLES: Record<TrustPillarId, string> = {
  'guest-fee': 'Skipped guest service fee',
  hold: '30-minute hold, no card',
  'host-team': 'Nora and the local host team',
  flexibility: 'Wings and the two-house stay',
  'returning-club': 'Returning Guest Club',
  stewardship: 'Same rules and the same clocks',
};

const FALLBACK_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const KICKER = 'Direct vs Airbnb and VRBO';
const TITLE = 'A plain comparison';
const DIRECT_LABEL = 'Direct on Utah Mountain Luxury';
const OTA_LABEL = 'Airbnb / VRBO';

export type IllustrativePlatformFees = {
  kind: 'illustrative-platform-fee';
  directQuoteCents: number;
  airbnbFeeBps: number;
  vrboFeeBps: number;
  airbnbKeepBps: number;
  vrboKeepBps: number;
  airbnbPlatformFeeCents: number;
  vrboPlatformFeeCents: number;
  quoteCaption: string;
  airbnbCaption: string;
  vrboCaption: string;
  directQuoteLabel: string;
  airbnbFeeLabel: string;
  vrboFeeLabel: string;
  headline: string;
};

export type TrustPillar = {
  id: TrustPillarId;
  title: string;
  direct: string;
  ota: string;
};

export type DirectTrustComparison = {
  scope: TrustScope;
  kicker: string;
  title: string;
  houseLabel: string;
  setting: string;
  directLabel: string;
  otaLabel: string;
  href: string;
  companionHref: string | null;
  companionLabel: string | null;
  cta: string;
  ctaNote: string;
  feeWithheld: string;
  fee: IllustrativePlatformFees | null;
  pillars: readonly TrustPillar[];
};

function gap(parts: readonly string[], joiner = '\\s+'): string {
  return parts.join(joiner);
}

const PRICE = '$';

const SECRET = new RegExp(
  [gap(['door', 'codes?'], '\\s*'), ['wi', '-?', 'fi'].join(''), gap(['pass', 'words?'], '\\s*')].join('|'),
  'i',
);

const BOOKING = new RegExp(
  [gap(['book', 'now']), gap(['instantly', 'book']), gap(['we', 'will', 'charge'])].join('|'),
  'i',
);

const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\(\d{3}\)\s*\d{3}[-.\s]?\d{4}/;

const RATING = new RegExp(
  [
    '★',
    '⭐',
    String.raw`\b\d(?:\.\d{1,2})?\s*star(?:s)?\b`,
    gap(['aggregate', 'rating']),
    gap(['guest', 'reviews?']),
    gap(['rated', String.raw`\d`]),
    gap(['out', 'of', '5']),
  ].join('|'),
  'i',
);

/** Flags a price mark, a phone, a secret, a booking claim, or a rating. */
export function trustSafetyIssues(text: string, allowPrice = false): string[] {
  const issues: string[] = [];
  if (!allowPrice && text.includes(PRICE)) issues.push('price');
  if (PHONE.test(text)) issues.push('phone');
  if (SECRET.test(text)) issues.push('secret');
  if (BOOKING.test(text)) issues.push('booking-claim');
  if (RATING.test(text)) issues.push('rating');
  return issues;
}

export function isTrustScope(value: unknown): value is TrustScope {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

function normalizeScope(value: unknown): TrustScope {
  return isTrustScope(value) ? value : 'river';
}

function housesFor(scope: TrustScope): HouseId[] {
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function houseLabel(house: HouseId): string {
  return houseDisplayName(house) ?? FALLBACK_LABEL[house];
}

function scopeLabel(scope: TrustScope): string {
  if (scope === 'together') return `${houseLabel('river')} and ${houseLabel('ranch')}`;
  return houseLabel(scope);
}

function uniqueLines(lines: readonly string[]): string[] {
  const kept: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line || kept.includes(line) || trustSafetyIssues(line).length > 0) continue;
    kept.push(line);
  }
  return kept;
}

function joinLines(lines: readonly string[]): string {
  return uniqueLines(lines).join(' ');
}

function absorb(lines: string[], raw: string): void {
  const line = raw.replace(/\s+/g, ' ').trim();
  if (!line || trustSafetyIssues(line).length > 0) return;
  const lower = line.toLowerCase();
  const index = lines.findIndex((item) => {
    const have = item.toLowerCase();
    return have.includes(lower) || lower.includes(have);
  });
  if (index === -1) {
    lines.push(line);
    return;
  }
  const current = lines[index];
  if (current && line.length > current.length) lines[index] = line;
}

function settingSentence(house: HouseId): string {
  const setting = houseProfile(house).setting.trim();
  const end = setting.indexOf('.');
  if (end === -1) return setting;
  return setting.slice(0, end + 1).trim();
}

function settingClause(house: HouseId): string {
  return settingSentence(house).replace(/\.$/, '');
}

function placeName(house: HouseId): string | null {
  const sentence = settingSentence(house);
  if (sentence.includes('Provo Canyon')) return 'Provo Canyon';
  if (sentence.includes('Lindon')) return 'Lindon';
  return null;
}

function teamPhrase(scope: TrustScope): string {
  const places: string[] = [];
  for (const house of housesFor(scope)) {
    const place = placeName(house);
    if (place && !places.includes(place)) places.push(place);
  }
  if (places.length === 0) return 'the local host team';
  if (places.length === 1) return `the local ${places[0]} host team`;
  return `the local host team in ${places.join(' and ')}`;
}

function settingLine(scope: TrustScope): string {
  return joinLines(housesFor(scope).map((house) => settingSentence(house)));
}

function factValue(house: HouseId, label: string): string {
  return houseFacts(house).find((fact) => fact.label === label)?.value?.trim() ?? '';
}

function countNoun(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function wingSentence(unit: RiverUnit): string {
  return `${unit.name} sleeps ${unit.sleeps} in ${countNoun(unit.bedrooms, 'bedroom')} with ${countNoun(unit.beds, 'bed')} and ${countNoun(unit.baths, 'bath')}.`;
}

function privilegeCopy(id: PrivilegeId): string {
  return recognizeAlumni().privileges.find((item) => item.id === id)?.detail ?? '';
}

function publishedSentences(detail: string): string[] {
  return detail
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function sentenceMatching(detail: string, pattern: RegExp): string {
  return publishedSentences(detail).find((sentence) => pattern.test(sentence)) ?? '';
}

function liveQuoteCents(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) return null;
  if (value <= 0 || value > MAX_ILLUSTRATIVE_QUOTE_CENTS) return null;
  return value;
}

/**
 * Host platform fee on a guest quote.
 * The published fee is a share of the guest price, so this is quote × fee basis
 * points. It is not rebuilt from a host payout.
 */
function platformFeeCents(quoteCents: number, feeBps: number): number {
  return Math.round((quoteCents * feeBps) / BASIS_POINT_SCALE);
}

function formatUsdFromCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / 100);
  const remainder = abs % 100;
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const padded = String(remainder).padStart(2, '0');
  return `${negative ? '-' : ''}$${grouped}.${padded}`;
}

function feeHeadline(quoteLabel: string, airbnbLabel: string, vrboLabel: string): string {
  return [
    'Illustrative platform-fee estimate only, not a quoted discount and not an Airbnb or VRBO guest total.',
    `Published Airbnb keep is ${AIRBNB_KEEP_BPS} basis points and the host platform fee is ${AIRBNB_FEE_BPS} basis points.`,
    `Published VRBO keep is ${VRBO_KEEP_BPS} basis points and the host platform fee is ${VRBO_FEE_BPS} basis points.`,
    `On this live direct quote of ${quoteLabel}, that Airbnb platform fee is ${airbnbLabel} and that VRBO platform fee is ${vrboLabel}.`,
    'A direct stay has no platform fee.',
    'This illustration is not subtracted from the direct quote.',
  ].join(' ');
}

/** Labeled illustration of the published platform fees. Null when no live quote is usable. */
export function illustrativePlatformFees(directQuoteCents?: number | null): IllustrativePlatformFees | null {
  const quote = liveQuoteCents(directQuoteCents);
  if (quote === null) return null;
  const airbnbPlatformFeeCents = platformFeeCents(quote, AIRBNB_FEE_BPS);
  const vrboPlatformFeeCents = platformFeeCents(quote, VRBO_FEE_BPS);
  const directQuoteLabel = formatUsdFromCents(quote);
  const airbnbFeeLabel = formatUsdFromCents(airbnbPlatformFeeCents);
  const vrboFeeLabel = formatUsdFromCents(vrboPlatformFeeCents);
  return {
    kind: 'illustrative-platform-fee',
    directQuoteCents: quote,
    airbnbFeeBps: AIRBNB_FEE_BPS,
    vrboFeeBps: VRBO_FEE_BPS,
    airbnbKeepBps: AIRBNB_KEEP_BPS,
    vrboKeepBps: VRBO_KEEP_BPS,
    airbnbPlatformFeeCents,
    vrboPlatformFeeCents,
    quoteCaption: 'Live direct quote',
    airbnbCaption: `Airbnb host platform fee, ${AIRBNB_FEE_BPS} basis points, illustrative`,
    vrboCaption: `VRBO host platform fee, ${VRBO_FEE_BPS} basis points, illustrative`,
    directQuoteLabel,
    airbnbFeeLabel,
    vrboFeeLabel,
    headline: feeHeadline(directQuoteLabel, airbnbFeeLabel, vrboFeeLabel),
  };
}

function feeWithheldCopy(hasQuote: boolean): string {
  if (hasQuote) return HONESTY_LINE;
  return `${HONESTY_LINE} Without a live direct quote, this card does not estimate those fees.`;
}

function guestFeeDirect(hasQuote: boolean): string {
  const extra = hasQuote
    ? 'The labeled illustration uses the published platform-fee basis points on the live quote. It is not a guest discount.'
    : 'Without a live direct quote, this card does not estimate those fees.';
  return joinLines([HONESTY_LINE, extra]);
}

function guestFeeOta(): string {
  return 'Airbnb and VRBO charge a guest service fee, and each channel keeps a host platform fee. Those schedules are not turned into a discount on this card.';
}

function holdDirect(): string {
  const saved = privilegeCopy('direct-savings');
  const hold =
    publishedSentences(saved).find((sentence) => /30 minutes/.test(sentence) && /no card/i.test(sentence)) ?? '';
  return joinLines([
    hold,
    'The host reviews your group and your dates during that hold.',
    'Sending the request does not confirm the stay.',
  ]);
}

function holdOta(): string {
  return 'Airbnb and VRBO can take a card before this host has reviewed the group and the dates. A direct request waits for that review and takes no card on the form.';
}

function hostDirect(scope: TrustScope): string {
  const team = sentenceMatching(privilegeCopy('direct-savings'), /local Utah team/);
  const places = housesFor(scope).map((house) => {
    const where = settingClause(house);
    return where ? `${houseLabel(house)}: ${where}.` : '';
  });
  return joinLines([
    `You reach Nora and ${teamPhrase(scope)}.`,
    privilegeCopy('nora-memory'),
    team,
    'Direct access is not generic call-center ticketing.',
    ...places,
  ]);
}

function hostOta(scope: TrustScope): string {
  return `Airbnb and VRBO questions stay in marketplace ticketing. That queue is not Nora and not ${teamPhrase(scope)}.`;
}

function flexibilityLead(scope: TrustScope): string {
  if (scope === 'together') return `This request is ${houseLabel('river')} and ${houseLabel('ranch')} together.`;
  if (scope === 'river') return `${houseLabel('river')} can be requested whole or by wing.`;
  if (scope === 'ranch') return `This request is ${houseLabel('ranch')}.`;
  return `This request is ${houseLabel('lindon')}.`;
}

function flexibilityDirect(scope: TrustScope): string {
  const wingSleeps = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.sleeps, 0);
  const wingTotal =
    wingSleeps === SLEEPS.river
      ? `The wings together sleep ${wingSleeps}.`
      : `The wings together sleep ${wingSleeps}. ${houseLabel('river')} sleeps ${SLEEPS.river}.`;
  const where = settingClause('river');
  const located = where ? `These wings are at ${houseLabel('river')} (${where}).` : '';
  const compound =
    togetherLine() ?? `${houseLabel('ranch')} and ${houseLabel('river')} together sleep ${SLEEPS_TOGETHER}.`;
  const apart = `${houseLabel('lindon')} sleeps ${SLEEPS.lindon}. It is a separate house and is not part of that together count.`;
  return joinLines([
    flexibilityLead(scope),
    located,
    ...RIVER_UNIT_DETAIL.map(wingSentence),
    wingTotal,
    `${houseLabel('river')} sleeps ${SLEEPS.river}.`,
    `${houseLabel('ranch')} sleeps ${SLEEPS.ranch}.`,
    compound,
    apart,
  ]);
}

function flexibilityOta(): string {
  return `Airbnb and VRBO list each River wing and each house as its own stay. A direct request can name one wing, the whole ${houseLabel('river')}, or ${houseLabel('ranch')} with ${houseLabel('river')}, and the host reviews that group during the hold.`;
}

function clubDirect(): string {
  const first = ALUMNI_TIERS.find((tier) => tier.id === 'first-direct');
  const founding = ALUMNI_TIERS.find((tier) => tier.id === 'founding-circle');
  const rate = sentenceMatching(founding?.summary ?? '', /rate stays/i);
  return joinLines([
    'Returning Guest Club privileges are hospitality, counted from direct stays.',
    first?.summary ?? '',
    privilegeCopy('turnaround-flex'),
    privilegeCopy('seasonal-lookahead'),
    rate,
  ]);
}

function clubOta(): string {
  return 'A stay on Airbnb or VRBO is not entered as a direct stay, so Returning Guest Club privileges are not counted from it.';
}

function clockSentence(houses: readonly HouseId[]): string {
  const rows = houses.map((house) => ({
    house,
    checkIn: factValue(house, 'Check-in'),
    checkOut: factValue(house, 'Check-out'),
  }));
  const ready = rows.filter((row) => row.checkIn && row.checkOut);
  const first = ready[0];
  if (!first) return '';
  const same =
    ready.length === rows.length &&
    ready.every((row) => row.checkIn === first.checkIn && row.checkOut === first.checkOut);
  if (same) {
    const where = houses.map((house) => houseLabel(house)).join(' and ');
    return `Published check-in is ${first.checkIn} and check-out is ${first.checkOut} at ${where}.`;
  }
  return ready
    .map((row) => `Published check-in at ${houseLabel(row.house)} is ${row.checkIn} and check-out is ${row.checkOut}.`)
    .join(' ');
}

function departureLines(houses: readonly HouseId[]): string[] {
  const lists = houses.map((house) => ({ house, steps: [...houseStay(house).checkout] }));
  const first = lists[0];
  if (!first) return [];
  const shared = first.steps.filter((step) => lists.every((list) => list.steps.includes(step)));
  const lines: string[] = [];
  if (shared.length > 0) lines.push(`Published departure: ${shared.join(' ')}`);
  for (const list of lists) {
    for (const step of list.steps) {
      if (!shared.includes(step)) lines.push(step);
    }
  }
  return lines;
}

function stewardshipDirect(scope: TrustScope): string {
  const houses = housesFor(scope);
  const lines: string[] = [];
  absorb(lines, clockSentence(houses));
  for (const house of houses) {
    const quiet = quietHoursSentence(house);
    if (quiet) absorb(lines, houses.length > 1 ? `${houseLabel(house)}: ${quiet}` : quiet);
    const pets = petRule(house);
    if (pets) absorb(lines, houses.length > 1 ? `${houseLabel(house)}: ${pets}` : pets);
    for (const rule of houseRules(house)) {
      const text = houses.length > 1 ? `${houseLabel(house)}: ${rule.text}` : rule.text;
      absorb(lines, text);
    }
  }
  for (const line of departureLines(houses)) absorb(lines, line);
  return lines.join(' ');
}

function stewardshipOta(): string {
  return 'Airbnb and VRBO stays follow these same published check-in and check-out clocks, quiet hours, and house rules. The channel does not loosen them.';
}

function pillarFor(id: TrustPillarId, scope: TrustScope, hasQuote: boolean): TrustPillar {
  const title = PILLAR_TITLES[id];
  switch (id) {
    case 'guest-fee':
      return { id, title, direct: guestFeeDirect(hasQuote), ota: guestFeeOta() };
    case 'hold':
      return { id, title, direct: holdDirect(), ota: holdOta() };
    case 'host-team':
      return { id, title, direct: hostDirect(scope), ota: hostOta(scope) };
    case 'flexibility':
      return { id, title, direct: flexibilityDirect(scope), ota: flexibilityOta() };
    case 'returning-club':
      return { id, title, direct: clubDirect(), ota: clubOta() };
    case 'stewardship':
      return { id, title, direct: stewardshipDirect(scope), ota: stewardshipOta() };
    default: {
      const never: never = id;
      return never;
    }
  }
}

function hrefFor(scope: TrustScope): { href: string; companionHref: string | null; companionLabel: string | null } {
  if (scope === 'together') {
    return {
      href: '/houses/river/',
      companionHref: '/houses/ranch/',
      companionLabel: `Open dates at ${houseLabel('ranch')}`,
    };
  }
  return { href: `/houses/${scope}/`, companionHref: null, companionLabel: null };
}

function ctaNoteFor(scope: TrustScope): string {
  if (scope === 'together') {
    return `A two-house request is reviewed from the ${houseLabel('river')} page. The ${houseLabel('ranch')} page is linked beside the button. No card is taken on the form.`;
  }
  return 'The house page quotes the stay from the live calendar. No card is taken on the form.';
}

/** Primary house-page path for this comparison. Together opens on the River House page. */
export function directTrustHref(house?: unknown): string {
  return hrefFor(normalizeScope(house)).href;
}

/** The six-pillar comparison. Unknown houses read as the River House. */
export function directTrustComparison(house?: unknown, directQuoteCents?: number | null): DirectTrustComparison {
  const scope = normalizeScope(house);
  const fee = illustrativePlatformFees(directQuoteCents);
  const links = hrefFor(scope);
  return {
    scope,
    kicker: KICKER,
    title: TITLE,
    houseLabel: scopeLabel(scope),
    setting: settingLine(scope),
    directLabel: DIRECT_LABEL,
    otaLabel: OTA_LABEL,
    href: links.href,
    companionHref: links.companionHref,
    companionLabel: links.companionLabel,
    cta: DIRECT_TRUST_CTA,
    ctaNote: ctaNoteFor(scope),
    feeWithheld: feeWithheldCopy(fee !== null),
    fee,
    pillars: TRUST_PILLAR_IDS.map((id) => pillarFor(id, scope, fee !== null)),
  };
}

function feeBlob(fee: IllustrativePlatformFees): string {
  return [
    fee.quoteCaption,
    fee.airbnbCaption,
    fee.vrboCaption,
    fee.directQuoteLabel,
    fee.airbnbFeeLabel,
    fee.vrboFeeLabel,
    fee.headline,
  ].join('\n');
}

/** Every guest-readable line, for a safety sweep. */
export function directTrustPlainText(view: DirectTrustComparison): string {
  return [
    view.kicker,
    view.title,
    view.houseLabel,
    view.setting,
    view.directLabel,
    view.otaLabel,
    view.feeWithheld,
    view.fee ? feeBlob(view.fee) : '',
    ...view.pillars.flatMap((pillar) => [pillar.title, pillar.direct, pillar.ota]),
    view.cta,
    view.ctaNote,
    view.companionLabel ?? '',
    view.href,
    view.companionHref ?? '',
  ]
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .join('\n');
}

/** Safety problems in the guest-readable comparison. Empty when the card is clean. */
export function directTrustIssues(view: DirectTrustComparison): string[] {
  const issues: string[] = [];
  const pillarText = view.pillars.flatMap((pillar) => [pillar.title, pillar.direct, pillar.ota]).join('\n');
  const chrome = [
    view.kicker,
    view.title,
    view.houseLabel,
    view.setting,
    view.directLabel,
    view.otaLabel,
    view.feeWithheld,
    view.cta,
    view.ctaNote,
    view.companionLabel ?? '',
  ].join('\n');
  for (const issue of trustSafetyIssues(pillarText)) issues.push(`pillar:${issue}`);
  for (const issue of trustSafetyIssues(chrome)) issues.push(`chrome:${issue}`);
  const prose = `${pillarText}\n${chrome}`;
  if (!/guest service fee/i.test(prose)) issues.push('missing-guest-fee');
  if (!/30 minutes/.test(pillarText)) issues.push('missing-hold');
  if (!/Nora/.test(pillarText)) issues.push('missing-nora');
  if (!/no card/i.test(prose)) issues.push('missing-no-card');
  if (view.fee) {
    const priced = feeBlob(view.fee);
    for (const issue of trustSafetyIssues(priced, true)) issues.push(`fee:${issue}`);
    if (!priced.includes(PRICE)) issues.push('fee:missing-amount');
    if (!/illustrative/i.test(priced)) issues.push('fee:unlabeled');
    if (!/not a quoted discount/i.test(priced)) issues.push('fee:unlabeled-discount');
    if (/you save|%\s*off|percent off/i.test(priced)) issues.push('fee:fake-discount');
    if (/guest service fee/i.test(view.fee.headline)) issues.push('fee:guest-fee-priced');
  } else if (directTrustPlainText(view).includes(PRICE)) {
    issues.push('invented-price');
  }
  return issues;
}
