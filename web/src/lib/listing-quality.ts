/**
 * Read-only storefront listing audit for River, Ranch, and Lindon.
 *
 * Scores come from the published catalogs: gallery captions, house profile and
 * facts, the stay guide, house rules, and experience hubs. The check never
 * writes those modules. `hideLindon` drops Lindon from the scorecards, the
 * portfolio average, and the plain-text report.
 */
import { cardAmenities, houseFacts, houseProfile } from './house-catalog';
import { houseGallery } from './house-photos';
import { houseRules, quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS } from './house-stay';
import { EXPERIENCE_SLUGS, experienceHubs } from './experience-hubs';
import type { HouseId } from './market/types';

export const LISTING_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type ListingHouseId = (typeof LISTING_HOUSES)[number];

export const LISTING_HOUSE_LABEL: Record<ListingHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const LISTING_CHECK_IDS = ['gallery', 'facts', 'stay', 'rules', 'brand', 'hubs'] as const;
export type ListingCheckId = (typeof LISTING_CHECK_IDS)[number];

export const LISTING_CHECK_LABEL: Record<ListingCheckId, string> = {
  gallery: 'Published gallery photos',
  facts: 'Sleep counts, facts, and highlights',
  stay: 'Stay guide and clocks',
  rules: 'House rules and quiet hours',
  brand: 'Brand-safety cleanliness',
  hubs: 'Experience hub coverage',
};

export const LISTING_AUDIT_TITLE = 'Storefront Listing Audit Report';

/** Phrases the public storefront must not use. Matching is case-insensitive. */
export const LISTING_FORBIDDEN_BOOKING = [
  'book now',
  'instant book',
  'book instantly',
  'instantly book',
  'instant booking',
  'instant-book',
  'instant-booking',
  'reserve now',
  'pay now',
] as const;

export const LISTING_BRAND_ISSUES = ['door-code', 'wifi-password', 'phone', 'instant-booking'] as const;
export type ListingBrandIssue = (typeof LISTING_BRAND_ISSUES)[number];

export type ListingCheckStatus = 'pass' | 'attention';

export type ListingQualityOptions = {
  hideLindon?: boolean;
};

export type ListingCheck = {
  id: ListingCheckId;
  label: string;
  status: ListingCheckStatus;
  detail: string;
};

export type ListingHouseScore = {
  id: ListingHouseId;
  label: string;
  score: number;
  passed: number;
  total: number;
  checks: readonly ListingCheck[];
};

export type ListingHubRow = {
  slug: string;
  path: string;
  headline: string;
  houses: readonly ListingHouseId[];
  labels: readonly string[];
  linked: boolean;
};

export type ListingQualityReport = {
  title: typeof LISTING_AUDIT_TITLE;
  hideLindon: boolean;
  houses: readonly ListingHouseScore[];
  score: number;
  ready: boolean;
  checksPassed: number;
  checksTotal: number;
  hubs: readonly ListingHubRow[];
  text: string;
};

const CLOCK = /^(?:1[0-2]|0?[1-9]):[0-5]\d\s?(?:AM|PM)$/;
const QUIET = /^Quiet hours \d{1,2}(?::\d{2})?\s*(?:AM|PM) to \d{1,2}(?::\d{2})?\s*(?:AM|PM)\.$/;
const DOOR_CODE = /\bdoor\s*codes?\b/i;
const WIFI_PASSWORD = /\bpasswords?\b/i;
const PHONE_801 = /(?:^|\D)801-\d{3}-\d{4}\b/;
const BOOKING_PHRASE = new RegExp(
  `\\b(?:${[...LISTING_FORBIDDEN_BOOKING]
    .sort((left, right) => right.length - left.length)
    .map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'))
    .join('|')})\\b`,
  'i',
);

const FACT_LABELS = ['Guests', 'Bedrooms', 'Baths', 'Check-in', 'Check-out'] as const;

export function visibleListingHouses(hideLindon?: boolean): ListingHouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return [...LISTING_HOUSES];
}

export function listingDeskLead(hideLindon?: boolean): string {
  const names = joinLabels(visibleListingHouses(hideLindon).map((house) => LISTING_HOUSE_LABEL[house]));
  return `Gallery, stay facts, house rules, and experience hubs for ${names}. Each house scores 0 to 100 from the published catalogs.`;
}

/**
 * Brand-safety checker for public catalog copy.
 * Flags door codes, Wi-Fi passwords, `801-` phone numbers, and instant-booking phrases.
 * A published amenity such as "Fast Wi-Fi" is clean. "Reserve ahead" is clean.
 */
export function listingBrandIssues(text: string): ListingBrandIssue[] {
  if (text.trim() === '') return [];
  const issues: ListingBrandIssue[] = [];
  if (DOOR_CODE.test(text)) issues.push('door-code');
  if (WIFI_PASSWORD.test(text)) issues.push('wifi-password');
  if (PHONE_801.test(text)) issues.push('phone');
  if (BOOKING_PHRASE.test(text)) issues.push('instant-booking');
  return issues;
}

/** Published lines for one house, read from the live catalogs. */
export function listingPublicLines(house: ListingHouseId): string[] {
  const lines: string[] = [];
  const add = (value: string | null | undefined) => {
    if (typeof value !== 'string') return;
    const line = value.trim();
    if (line) lines.push(line);
  };

  const profile = houseProfile(house);
  add(profile.tagline);
  add(profile.scale);
  add(profile.setting);
  for (const paragraph of profile.story) add(paragraph);
  for (const highlight of profile.highlights) {
    add(highlight.title);
    add(highlight.detail);
  }
  for (const room of profile.rooms) {
    add(room.name);
    add(room.beds);
    add(room.where);
    add(room.note);
  }
  for (const group of profile.amenityGroups) {
    add(group.title);
    for (const item of group.items) add(item);
  }
  for (const fact of houseFacts(house)) {
    add(fact.label);
    add(fact.value);
  }
  for (const amenity of cardAmenities(house)) add(amenity);

  const stay = houseStay(house);
  add(stay.checkIn);
  add(stay.checkOut);
  add(stay.bedrooms);
  add(stay.arrival);
  add(stay.parking);
  add(stay.emergency);
  for (const note of stay.notes) {
    add(note.title);
    add(note.body);
  }
  for (const step of stay.checkout) add(step);
  for (const place of stay.nearby) {
    add(place.name);
    add(place.note);
    add(place.area);
  }

  for (const rule of houseRules(house)) add(rule.text);
  add(quietHoursSentence(house));

  for (const photo of houseGallery(house)) add(photo.caption);

  for (const hub of experienceHubs()) {
    const covers = hub.primaryHouse === house || hub.houses.some((card) => card.id === house);
    if (!covers) continue;
    add(hub.kicker);
    add(hub.headline);
    add(hub.seoTitle);
    add(hub.description);
    add(hub.lede);
    add(hub.region);
    add(hub.path);
    for (const kind of hub.touristType) add(kind);
    for (const block of hub.essay) {
      add(block.heading);
      for (const paragraph of block.paragraphs) add(paragraph);
    }
    for (const stop of hub.distances) {
      add(stop.place);
      add(stop.from);
      add(stop.detail);
    }
    for (const row of hub.faq) {
      add(row.question);
      add(row.answer);
    }
    for (const card of hub.houses) {
      add(card.name);
      add(card.href);
      add(card.tagline);
      add(card.scale);
      for (const amenity of card.amenities) add(amenity);
      for (const point of card.points) add(point);
      add(card.photo.caption);
      add(card.photo.src);
    }
  }

  return lines;
}

/** Integer 0–100 from how many checks passed. */
export function listingReadinessScore(passed: number, total: number): number {
  if (!Number.isInteger(passed) || !Number.isInteger(total) || total <= 0 || passed < 0) return 0;
  return clampScore((Math.min(passed, total) * 100) / total);
}

/** Portfolio average. `hideLindon` removes Lindon before the mean is taken. */
export function portfolioReadiness(
  houses: readonly { id: ListingHouseId; score: number }[],
  options?: ListingQualityOptions,
): number {
  const visible = houses.filter((house) => !(options?.hideLindon === true && house.id === 'lindon'));
  if (visible.length === 0) return 0;
  const total = visible.reduce((sum, house) => sum + house.score, 0);
  return clampScore(total / visible.length);
}

/** Audit the live catalogs. Reads only. */
export function auditListingQuality(options?: ListingQualityOptions): ListingQualityReport {
  const hideLindon = options?.hideLindon === true;
  const houses = visibleListingHouses(hideLindon).map((house) => scoreHouse(house));
  const hubs = hubCoverage(hideLindon);
  const checksPassed = houses.reduce((sum, house) => sum + house.passed, 0);
  const checksTotal = houses.reduce((sum, house) => sum + house.total, 0);
  const score = portfolioReadiness(houses, { hideLindon });
  const ready = houses.length > 0 && houses.every((house) => house.checks.every((item) => item.status === 'pass'));
  const report: ListingQualityReport = {
    title: LISTING_AUDIT_TITLE,
    hideLindon,
    houses,
    score,
    ready,
    checksPassed,
    checksTotal,
    hubs,
    text: '',
  };
  return { ...report, text: sealText(formatReport(report), hideLindon) };
}

function scoreHouse(house: ListingHouseId): ListingHouseScore {
  const checks: ListingCheck[] = [
    galleryCheck(house),
    factsCheck(house),
    stayCheck(house),
    rulesCheck(house),
    brandCheck(house),
    hubsCheck(house),
  ];
  const passed = checks.filter((item) => item.status === 'pass').length;
  return {
    id: house,
    label: LISTING_HOUSE_LABEL[house],
    score: listingReadinessScore(passed, checks.length),
    passed,
    total: checks.length,
    checks,
  };
}

function galleryCheck(house: ListingHouseId): ListingCheck {
  const photos = houseGallery(house);
  const problems: string[] = [];
  if (photos.length < 2) problems.push('count');
  const seen = new Set<string>();
  for (const photo of photos) {
    if (!photo.src.trim()) problems.push('src');
    if (!photo.caption.trim()) problems.push('caption');
    if (listingBrandIssues(photo.caption).length > 0) problems.push('secret');
    if (photo.src && seen.has(photo.src)) problems.push('duplicate');
    if (photo.src) seen.add(photo.src);
  }
  const outcome = passOrAttention(problems, `${photos.length} captioned photos`, 'Gallery needs attention');
  return makeCheck('gallery', outcome.status, outcome.detail);
}

function factsCheck(house: ListingHouseId): ListingCheck {
  const problems: string[] = [];
  const sleeps = SLEEPS[house];
  if (!Number.isInteger(sleeps) || sleeps < 1) problems.push('sleeps');
  const facts = houseFacts(house);
  if (facts.length !== FACT_LABELS.length || FACT_LABELS.some((label, index) => facts[index]?.label !== label)) {
    problems.push('labels');
  }
  const stay = houseStay(house);
  if (factValue(facts, 'Guests') !== `Sleeps ${sleeps}`) problems.push('guests');
  const bedrooms = Number(factValue(facts, 'Bedrooms'));
  const baths = Number(factValue(facts, 'Baths'));
  if (!Number.isInteger(bedrooms) || bedrooms < 1) problems.push('bedrooms');
  if (!Number.isInteger(baths) || baths < 1) problems.push('baths');
  if (factValue(facts, 'Check-in') !== stay.checkIn) problems.push('check-in');
  if (factValue(facts, 'Check-out') !== stay.checkOut) problems.push('check-out');

  const profile = houseProfile(house);
  if (profile.tagline.trim().length < 12) problems.push('tagline');
  if (profile.scale.trim().length < 8) problems.push('scale');
  if (profile.setting.trim().length < 12) problems.push('setting');
  if (profile.story.length < 2 || profile.story.some((paragraph) => paragraph.trim().length < 40)) problems.push('story');
  if (
    profile.highlights.length < 3 ||
    profile.highlights.some((item) => item.title.trim().length < 3 || item.detail.trim().length < 8)
  ) {
    problems.push('highlights');
  }
  if (profile.rooms.length < 1 || profile.rooms.some((room) => !room.name.trim() || !room.beds.trim() || !room.where.trim())) {
    problems.push('rooms');
  }
  if (
    profile.amenityGroups.length < 1 ||
    profile.amenityGroups.some((group) => !group.title.trim() || group.items.length < 1 || group.items.some((item) => !item.trim()))
  ) {
    problems.push('amenities');
  }
  const cards = cardAmenities(house);
  if (cards.length < 2 || cards[cards.length - 1] !== `Sleeps ${sleeps}`) problems.push('card');

  const outcome = passOrAttention(
    problems,
    `Sleeps ${sleeps}, ${bedrooms} bedrooms, ${baths} baths, ${profile.highlights.length} highlights`,
    'Facts need attention',
  );
  return makeCheck('facts', outcome.status, outcome.detail);
}

function stayCheck(house: ListingHouseId): ListingCheck {
  const stay = houseStay(house);
  const problems: string[] = [];
  if (stay.sleeps !== SLEEPS[house]) problems.push('sleeps');
  if (!CLOCK.test(stay.checkIn) || !CLOCK.test(stay.checkOut)) problems.push('clocks');
  if (stay.arrival.trim().length < 12 || stay.parking.trim().length < 8) problems.push('arrival');
  if (!stay.emergency.includes('911')) problems.push('emergency');
  if (stay.bedrooms == null || stay.bedrooms.trim().length < 8) problems.push('bedrooms');
  if (stay.checkout.length < 5 || stay.checkout.some((step) => step.trim().length < 3)) problems.push('checkout');
  if (stay.nearby.length < 3 || stay.nearby.some((place) => !place.name.trim() || !place.note.trim())) problems.push('nearby');
  if (stay.notes.some((note) => !note.title.trim() || !note.body.trim())) problems.push('notes');
  const outcome = passOrAttention(
    problems,
    `Check-in ${stay.checkIn}, check-out ${stay.checkOut}`,
    'Stay guide needs attention',
  );
  return makeCheck('stay', outcome.status, outcome.detail);
}

function rulesCheck(house: ListingHouseId): ListingCheck {
  const rules = houseRules(house);
  const problems: string[] = [];
  if (rules.length < 2) problems.push('count');
  const ids = new Set<string>();
  for (const rule of rules) {
    if (!rule.id.trim() || !rule.text.trim()) problems.push('text');
    if (ids.has(rule.id)) problems.push('duplicate');
    ids.add(rule.id);
  }
  if (!ids.has('stay')) problems.push('stay');
  const quiet = quietHoursSentence(house);
  if (!QUIET.test(quiet) || listingBrandIssues(quiet).length > 0) problems.push('quiet');
  const outcome = passOrAttention(problems, quiet, 'House rules need attention');
  return makeCheck('rules', outcome.status, outcome.detail);
}

function brandCheck(house: ListingHouseId): ListingCheck {
  const found = new Set<ListingBrandIssue>();
  for (const line of listingPublicLines(house)) {
    for (const issue of listingBrandIssues(line)) found.add(issue);
  }
  const issues = LISTING_BRAND_ISSUES.filter((kind) => found.has(kind));
  if (issues.length === 0) return makeCheck('brand', 'pass', 'Public catalog copy is clean');
  return makeCheck('brand', 'attention', `Brand safety needs attention: ${issues.join(', ')}`);
}

function hubsCheck(house: ListingHouseId): ListingCheck {
  const problems = hubCatalogProblems();
  const covering = experienceHubs().filter((hub) => hub.houses.some((card) => card.id === house));
  if (covering.length === 0) problems.push('missing');
  for (const hub of covering) {
    const cards = hub.houses.filter((card) => card.id === house);
    if (cards.length !== 1) problems.push('cards');
    for (const card of cards) {
      if (card.href !== `/houses/${house}/`) problems.push('href');
      if (card.sleeps !== SLEEPS[house]) problems.push('sleeps');
      if (!card.photo.src.trim() || !card.photo.caption.trim()) problems.push('photo');
      if (!card.name.trim() || !card.tagline.trim() || card.amenities.length === 0) problems.push('card');
      if (listingBrandIssues(`${card.href} ${card.name}`).length > 0) problems.push('secret');
    }
    if (!isListingHouse(hub.primaryHouse)) problems.push('primary');
  }
  const outcome = passOrAttention(
    problems,
    `${covering.length} hubs link to /houses/${house}/`,
    'Experience hubs need attention',
  );
  return makeCheck('hubs', outcome.status, outcome.detail);
}

function hubCatalogProblems(): string[] {
  const hubs = experienceHubs();
  const problems: string[] = [];
  if (hubs.length !== EXPERIENCE_SLUGS.length) problems.push('count');
  EXPERIENCE_SLUGS.forEach((slug, index) => {
    const hub = hubs[index];
    if (!hub || hub.slug !== slug) problems.push('slug');
    else if (hub.path !== `/experiences/${slug}/`) problems.push('path');
    if (hub && (!hub.headline.trim() || !hub.description.trim() || !hub.seoTitle.trim())) problems.push('seo');
  });
  if (new Set(hubs.map((hub) => hub.slug)).size !== hubs.length) problems.push('duplicate');
  return problems;
}

function hubCoverage(hideLindon: boolean): ListingHubRow[] {
  const rows: ListingHubRow[] = [];
  for (const hub of experienceHubs()) {
    const houses: ListingHouseId[] = [];
    for (const card of hub.houses) {
      if (!isListingHouse(card.id) || (hideLindon && card.id === 'lindon')) continue;
      if (!houses.includes(card.id)) houses.push(card.id);
    }
    if (houses.length === 0) continue;
    const linked =
      hub.path === `/experiences/${hub.slug}/` &&
      houses.every((id) => {
        const card = hub.houses.find((item) => item.id === id);
        return (
          card?.href === `/houses/${id}/` &&
          card.photo.src.trim().length > 0 &&
          card.photo.caption.trim().length > 0 &&
          card.sleeps === SLEEPS[id]
        );
      });
    rows.push({
      slug: hub.slug,
      path: hub.path,
      headline: hideLindon && /lindon/i.test(hub.headline) ? hub.slug : hub.headline,
      houses,
      labels: houses.map((id) => LISTING_HOUSE_LABEL[id]),
      linked,
    });
  }
  return rows;
}

function formatReport(view: ListingQualityReport): string {
  const lines: string[] = [
    view.title,
    `Houses: ${joinLabels(view.houses.map((house) => house.label))}`,
    `Portfolio readiness: ${view.score} / 100`,
    `Checks: ${view.checksPassed} / ${view.checksTotal}`,
    `Status: ${view.ready ? 'Ready' : 'Attention'}`,
    '',
  ];
  for (const house of view.houses) {
    lines.push(`${house.label} — ${house.score} / 100`);
    for (const item of house.checks) {
      const mark = item.status === 'pass' ? 'Pass' : 'Attention';
      lines.push(`${mark} — ${item.label} — ${item.detail}`);
    }
    lines.push('');
  }
  lines.push('Experience hub coverage');
  for (const hub of view.hubs) {
    const title = hub.headline.trim() && hub.headline !== hub.slug ? `${hub.slug} — ${hub.headline}` : hub.slug;
    lines.push(`${title} — ${hub.path} — ${joinLabels([...hub.labels])} — ${hub.linked ? 'linked' : 'attention'}`);
  }
  return lines.join('\n').trim();
}

function sealText(text: string, hideLindon: boolean): string {
  if (!hideLindon || !/lindon/i.test(text)) return text;
  return text
    .split('\n')
    .filter((line) => !/lindon/i.test(line))
    .join('\n')
    .trim();
}

function makeCheck(id: ListingCheckId, status: ListingCheckStatus, detail: string): ListingCheck {
  return { id, label: LISTING_CHECK_LABEL[id], status, detail };
}

function passOrAttention(
  problems: readonly string[],
  passDetail: string,
  failLabel: string,
): { status: ListingCheckStatus; detail: string } {
  const uniqueProblems = [...new Set(problems)];
  if (uniqueProblems.length === 0) return { status: 'pass', detail: passDetail };
  return { status: 'attention', detail: `${failLabel} (${uniqueProblems.join(', ')})` };
}

function factValue(facts: readonly { label: string; value: string }[], label: string): string {
  return facts.find((fact) => fact.label === label)?.value ?? '';
}

function joinLabels(labels: readonly string[]): string {
  if (labels.length === 0) return 'None';
  if (labels.length === 1) return labels[0] ?? 'None';
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value);
  if (rounded < 0) return 0;
  if (rounded > 100) return 100;
  return rounded;
}

function isListingHouse(value: HouseId | string): value is ListingHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}
