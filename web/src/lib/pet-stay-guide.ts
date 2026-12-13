/**
 * Dog-travel rules and Wasatch watershed trail notes for River, Ranch, and Lindon.
 *
 * Pet rules come from `petRule` (guest page, no fee amount). Yards, river notes, and
 * trail descriptions come from `houseProfile`, `houseStay`, and the Vivian Park canyon
 * pin. Salt Lake County watershed canyons are named as a warning for visitors. This
 * file does not read the DOM, quote a price, or move a house amenity onto another house.
 */

import { CANYON_PINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { houseRules, petRule } from './house-rules';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const PET_GUIDE_TITLE = 'Utah Dog-Friendly Stay Rules, Fenced-Yard & Wasatch Watershed Trail Guide';

export const PET_ASK_NORA =
  'Include dogs in your inquiry or stay request so Nora can confirm house-specific guidelines before holding.';

export const PET_HOLD_LINE = 'This guide does not send a request or hold a date.';

export const PET_BRIEF_CLOSE = 'Paste this into Nora chat or the family text. This brief quotes no prices.';

export const PROVO_LEASH_CONTRAST =
  'Provo Canyon and the Utah Valley parkway are leashed corridors, not Salt Lake County watershed canyons.';

export const WATERSHED_DOG_BAN =
  'Big Cottonwood Canyon, Little Cottonwood Canyon, and the Parleys and City Creek watershed zones prohibit dogs under the Salt Lake County watershed ordinance.';

export const WATERSHED_VISITOR_NOTE =
  'Out-of-state visitors who drive those Salt Lake canyons with a dog risk a citation or a wasted trip. This guide does not publish a fine amount.';

export const PET_TRAIL_CATEGORIES = [
  {
    id: 'leashed_canyon_valley',
    label: 'Leashed canyon and valley',
    detail: 'Provo Canyon and Utah Valley, on a leash.',
  },
  {
    id: 'watershed_no_dogs',
    label: 'Watershed, no dogs',
    detail: 'Salt Lake County watershed canyons that prohibit dogs.',
  },
  {
    id: 'dog_parks_stops',
    label: 'Dog parks and stops',
    detail: 'Map searches only. Confirm the stop before you go.',
  },
] as const;

export type PetTrailCategory = (typeof PET_TRAIL_CATEGORIES)[number]['id'];

export const PAW_SEASONS = [
  { id: 'winter', label: 'Winter snow', detail: 'Salt, ice-melt, and cold snow.' },
  { id: 'warm', label: 'Warm valley', detail: 'Hot pavement, foxtails, water, and snowmelt.' },
] as const;

export type PawSeason = (typeof PAW_SEASONS)[number]['id'];

export const WINTER_PAW_TIPS = [
  'Salt and ice-melt sting paws. Pack paw balm or booties and rinse paws after a walk.',
  'Cold snow lingers on valley sidewalks and the paved canyon path. This guide does not promise a cleared trail or an ice-free walk.',
  'The Provo River stays cold in winter. Keep dogs off the ice and back from the bank.',
] as const;

export const WARM_PAW_TIPS = [
  'Hot valley pavement burns paws. Test it with the back of your hand, and walk in the cooler part of the day.',
  'Foxtails in dry grass work into coats, ears, and paws. Check them after a valley walk.',
  'Carry water. A collapsible bowl is on the packing list.',
  'Spring snowmelt keeps the Provo River cold and fast on a warm day. Keep dogs out of the current.',
] as const;

export const PET_PACK_ITEMS = [
  {
    id: 'leash',
    label: 'Leash',
    detail: 'A leash for every dog before a gate, a sidewalk, or a trail.',
  },
  {
    id: 'waste-bags',
    label: 'Waste bags',
    detail: 'Bags for the yard, the parkway, and any valley corridor.',
  },
  {
    id: 'paw-care',
    label: 'Paw balm or booties',
    detail: 'Winter snow and salt or ice-melt chew at paws. Rinse after a walk.',
  },
  {
    id: 'water-bowl',
    label: 'Collapsible water bowl',
    detail: 'For valley heat and canyon walks. Bring water with you.',
  },
  {
    id: 'towel',
    label: 'Towel',
    detail: 'A towel for river spray or snow. Dogs stay out of the current.',
  },
  {
    id: 'crate-bed',
    label: 'Crate or bed, if you use one',
    detail: 'Bring the crate or bed your dog already uses. The houses do not publish a crate or a dog bed.',
  },
] as const;

export type PetPackItemId = (typeof PET_PACK_ITEMS)[number]['id'];

export type PetStayScope = HouseId | 'together';
export type PetStayView = PetStayScope | 'portfolio';

export type PetAccess = 'leashed' | 'prohibited' | 'confirm';

export type PetHousePolicy = {
  house: HouseId;
  name: string;
  rule: string;
  grounds: string;
};

export type PetTrailStop = {
  id: string;
  category: PetTrailCategory;
  name: string;
  area: string;
  access: PetAccess;
  accessLabel: string;
  note: string;
  source: string;
  mapsQuery: string;
  mapsUrl: string;
};

export type PetPackLine = (typeof PET_PACK_ITEMS)[number] & { packed: boolean };

export type PetStayGuideDraft = {
  scope: PetStayView;
  stayLabel: string;
  title: string;
  askNora: string;
  holdLine: string;
  watershedWarning: string;
  policies: PetHousePolicy[];
  category: PetTrailCategory;
  categoryLabel: string;
  stops: PetTrailStop[];
  season: PawSeason;
  seasonLabel: string;
  seasonTips: readonly string[];
  pack: PetPackLine[];
};

export type PetStayGuide = PetStayGuideDraft & { brief: string };

export type PetStayGuideInput = {
  house?: string | null;
  category?: string | null;
  season?: string | null;
  packed?: readonly string[] | null;
};

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const SECRET =
  /\$|door\s*code|\bwi-?fi\b|\bwifi\b|\bpassword\b|\b801-\d|\b435-\d|\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b|\bbook now\b|\binstantly book\b|\binstant book\b|\bpay now\b/i;

const RATINGS = /\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?-star\b|\bstar rating\b|\brated\s+\d|\breview score\b/i;

const BOOKING = /\bbook now\b|\binstantly book\b|\binstant book\b|\bpay now\b/i;

const DRIVE_TIME = /\b\d+\s*(?:minute|minutes|min|mins|hour|hours|hr|hrs)\b/i;

const SOAKS = /\bsauna\b|\bhot tub\b|\bpergola\b|\bfire pit\b|\bEV charger\b|\bbarrel\b/i;

const OFF_LEASH = /\boff[-\s]?leash\b/i;

const ACCESS_LABEL: Record<PetAccess, string> = {
  leashed: 'Leashed',
  prohibited: 'Dogs prohibited',
  confirm: 'Confirm before you go',
};

export function guestPetCopyOk(text: string): boolean {
  const value = text.trim();
  if (!value) return false;
  return !SECRET.test(value) && !RATINGS.test(value) && !BOOKING.test(value) && !DRIVE_TIME.test(value) && !SOAKS.test(value) && !OFF_LEASH.test(value);
}

function requireSafe(text: string, where: string): string {
  if (!guestPetCopyOk(text)) throw new Error(`Pet stay guide refused unsafe copy (${where}).`);
  return text;
}

export function normalizePetScope(value: string | null | undefined): PetStayView {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'portfolio';
}

export function normalizePetCategory(value: string | null | undefined): PetTrailCategory {
  const found = PET_TRAIL_CATEGORIES.find((item) => item.id === value);
  return found ? found.id : 'leashed_canyon_valley';
}

export function normalizePawSeason(value: string | null | undefined): PawSeason {
  const found = PAW_SEASONS.find((item) => item.id === value);
  return found ? found.id : 'winter';
}

export function normalizePacked(ids: readonly string[] | null | undefined): PetPackItemId[] {
  const wanted = new Set(ids ?? []);
  return PET_PACK_ITEMS.map((item) => item.id).filter((id) => wanted.has(id));
}

export function googleMapsSearchUrl(query: string): string {
  const clean = query.trim();
  if (!clean || !guestPetCopyOk(clean)) throw new Error('Pet trail map search is missing.');
  const params = new URLSearchParams({ api: '1', query: clean });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

function housesFor(scope: PetStayView): HouseId[] {
  if (scope === 'river' || scope === 'ranch' || scope === 'lindon') return [scope];
  return [...HOUSES];
}

function stayLabel(scope: PetStayView): string {
  if (scope === 'river' || scope === 'ranch' || scope === 'lindon') return HOUSE_NAME[scope];
  if (scope === 'together') return 'River, Ranch, and Lindon together';
  return 'All three Utah Mountain Luxury houses';
}

function sentence(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function joinSentences(parts: Array<string | null | undefined | false>): string {
  return parts
    .map((part) => (part ? sentence(part) : ''))
    .filter((part) => part.length > 0)
    .join(' ');
}

function amenity(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    const hit = group.items.find((item) => pattern.test(item) && guestPetCopyOk(item));
    if (hit) return hit;
  }
  return null;
}

function storySentence(house: HouseId, pattern: RegExp): string {
  for (const paragraph of houseProfile(house).story) {
    for (const piece of paragraph.split(/(?<=\.)\s+/)) {
      const line = piece.trim();
      if (pattern.test(line) && guestPetCopyOk(line)) return line;
    }
  }
  throw new Error(`Published story line missing for ${house}.`);
}

function highlightDetail(house: HouseId, pattern: RegExp): string {
  const hit = houseProfile(house).highlights.find((item) => pattern.test(item.detail) && guestPetCopyOk(item.detail));
  if (!hit) throw new Error(`Published highlight missing for ${house}.`);
  return hit.detail;
}

function settingClause(house: HouseId, pattern: RegExp): string {
  const match = houseProfile(house).setting.match(pattern);
  if (!match?.[0] || !guestPetCopyOk(match[0])) throw new Error(`Published setting clause missing for ${house}.`);
  return match[0];
}

function riverWaterRule(): string {
  const text = houseRules('river').find((rule) => rule.id === 'river')?.text ?? '';
  return requireSafe(text, 'river-water-rule');
}

function vivianPin() {
  const pin = CANYON_PINS.find((item) => item.id === 'vivian');
  if (!pin) throw new Error('Missing Vivian Park pin.');
  return pin;
}

function vivianUsesUs189(): boolean {
  return /\bUS-189\b/.test(vivianPin().corridor);
}

const LEASH = 'Keep dogs leashed outdoors and never leave pets unattended outside.';

const WILDLIFE =
  'Wasatch travel note: deer and moose use Provo Canyon. This is canyon guidance, not a listed house amenity.';

function groundsFor(house: HouseId): string {
  const yard = amenity(house, /\bfenced yard\b/i);
  if (house === 'lindon') {
    const named = yard ?? '';
    if (!named) throw new Error('Lindon fenced yard is missing from the listing.');
    return requireSafe(
      joinSentences([
        `The Lindon House publishes ${named}`,
        houseProfile('lindon').tagline,
        'The fenced yard is a sound place for supervised yard breaks in the valley',
        LEASH,
        storySentence('lindon', /Provo Canyon mouth is close enough for a canyon day/i),
        'That canyon day is not a substitute for the yard',
        'The Lindon House is not on the Provo River',
      ]),
      'grounds-lindon',
    );
  }
  if (house === 'ranch') {
    const named = yard ?? '';
    if (!named) throw new Error('Ranch fenced yard is missing from the listing.');
    const scale = requireSafe(houseProfile('ranch').scale, 'ranch-scale');
    const mouth = settingClause('ranch', /a short drive to the Provo Canyon mouth/i);
    return requireSafe(
      joinSentences([
        `The Ranch House publishes ${named} (${scale}), ${mouth}`,
        'Supervised time in that yard stays on the property',
        'The Ranch House is not on the Provo River',
        WILDLIFE,
        vivianUsesUs189()
          ? 'Canyon outings toward Vivian Park follow US-189 and can meet cold, fast Provo River water. Keep dogs back from the bank'
          : 'Canyon outings can meet cold, fast Provo River water. Keep dogs back from the bank',
        LEASH,
      ]),
      'grounds-ranch',
    );
  }
  const placed = storySentence('river', /paved river trail ends/i);
  const frontage = highlightDetail('river', /River frontage at Vivian Park/i);
  return requireSafe(
    joinSentences([
      yard ? `The River House publishes ${yard}` : 'The River House does not publish a fenced yard',
      placed,
      frontage,
      vivianUsesUs189() ? 'The canyon map places Vivian Park on US-189' : null,
      `The published river note: ${riverWaterRule()}`,
      WILDLIFE,
      'Keep dogs leashed outdoors, keep them back from the cold bank, and never leave pets unattended outside',
    ]),
    'grounds-river',
  );
}

export function petHousePolicies(scope: PetStayView | string | null | undefined): PetHousePolicy[] {
  return housesFor(normalizePetScope(scope)).map((house) => {
    const rule = petRule(house);
    if (!rule) throw new Error(`Published pet rule missing for ${house}.`);
    return {
      house,
      name: HOUSE_NAME[house],
      rule: requireSafe(rule, `pet-rule-${house}`),
      grounds: groundsFor(house),
    };
  });
}

function joinNames(houses: HouseId[]): string {
  const names = houses.map((house) => HOUSE_NAME[house]);
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

function citeNearby(houses: HouseId[], placeName: string): string[] {
  const groups = new Map<string, { houses: HouseId[]; note: string; area: string }>();
  for (const house of houses) {
    const place = houseStay(house).nearby.find((item) => item.name === placeName);
    if (!place || !guestPetCopyOk(place.note)) continue;
    const area = place.area && guestPetCopyOk(place.area) ? place.area : '';
    const key = `${place.note}||${area}`;
    const group = groups.get(key);
    if (group) group.houses.push(house);
    else groups.set(key, { houses: [house], note: place.note, area });
  }
  return [...groups.values()].map((group) => {
    const area = group.area ? ` Area: ${group.area}.` : '';
    return requireSafe(`${joinNames(group.houses)} guest guide: ${group.note}${area}`, `nearby-${placeName}`);
  });
}

function stop(input: Omit<PetTrailStop, 'mapsUrl' | 'accessLabel'> & { access: PetAccess }): PetTrailStop {
  const note = requireSafe(input.note, input.id);
  const mapsQuery = requireSafe(input.mapsQuery, `${input.id}-query`);
  return {
    ...input,
    note,
    mapsQuery,
    accessLabel: ACCESS_LABEL[input.access],
    mapsUrl: googleMapsSearchUrl(mapsQuery),
  };
}

function leashedStops(houses: HouseId[]): PetTrailStop[] {
  const parkway = citeNearby(houses, 'Provo River Parkway');
  if (parkway.length === 0) throw new Error('Provo River Parkway is missing from the guest guide.');
  const pin = vivianPin();
  const bridal = citeNearby(houses, 'Bridal Veil Falls');
  return [
    stop({
      id: 'provo-river-parkway',
      category: 'leashed_canyon_valley',
      name: 'Provo River Parkway',
      area: 'Provo Canyon and Utah Valley',
      access: 'leashed',
      source: 'Guest guide',
      mapsQuery: 'Provo River Parkway, Utah',
      note: joinSentences([
        ...parkway,
        'Keep dogs leashed on the paved trail',
        'This guide does not publish hours or a drive time',
      ]),
    }),
    stop({
      id: 'vivian-lower-canyon',
      category: 'leashed_canyon_valley',
      name: 'Vivian Park and lower canyon walks',
      area: 'Provo Canyon',
      access: 'leashed',
      source: 'Canyon map and the guest guide',
      mapsQuery: pin.mapsQuery,
      note: joinSentences([
        requireSafe(pin.note, 'vivian-note'),
        ...bridal,
        'Lower canyon walks stay on a leash',
        vivianUsesUs189() ? 'The canyon map places Vivian Park on US-189' : null,
        'Deer and moose use the canyon. Keep dogs back from the cold, fast Provo River and never leave a pet unattended outside',
        'This guide does not publish hours or a drive time',
      ]),
    }),
    stop({
      id: 'lindon-valley-corridors',
      category: 'leashed_canyon_valley',
      name: 'Utah Valley and Lindon neighborhood corridors',
      area: 'Lindon and Utah Valley',
      access: 'leashed',
      source: 'Map search only',
      mapsQuery: 'Utah Valley Lindon neighborhood trails',
      note: 'A Google Maps search for Utah Valley and Lindon neighborhood trails. Keep dogs leashed. This guide does not publish hours or a drive time.',
    }),
  ];
}

function watershedStops(): PetTrailStop[] {
  const zones = [
    ['big-cottonwood', 'Big Cottonwood Canyon', 'Big Cottonwood Canyon, UT'],
    ['little-cottonwood', 'Little Cottonwood Canyon', 'Little Cottonwood Canyon, UT'],
    ['parleys-watershed', 'Parleys Canyon watershed zone', 'Parleys Canyon watershed, UT'],
    ['city-creek-watershed', 'City Creek watershed zone', 'City Creek Canyon watershed, Salt Lake City, UT'],
  ] as const;
  return zones.map(([id, name, mapsQuery]) =>
    stop({
      id,
      category: 'watershed_no_dogs',
      name,
      area: 'Salt Lake County watershed',
      access: 'prohibited',
      source: 'Salt Lake County watershed ordinance',
      mapsQuery,
      note: `${name} is covered by the Salt Lake County watershed ordinance, which prohibits dogs. Do not drive there with a dog. A citation or a wasted trip is the usual result for visitors who miss the rule. This guide does not publish a fine amount, hours, or a drive time.`,
    }),
  );
}

function dogParkStops(): PetTrailStop[] {
  const searches = [
    ['lindon-dog-park-search', 'Lindon dog-park search', 'Lindon, Utah Valley', 'dog park Lindon UT'],
    ['utah-valley-dog-park-search', 'Utah Valley dog-park search', 'Utah Valley', 'dog park Provo UT'],
    ['leashed-valley-stop-search', 'Leashed valley walk search', 'Utah Valley', 'leashed dog walk Utah Valley'],
  ] as const;
  return searches.map(([id, name, area, mapsQuery]) =>
    stop({
      id,
      category: 'dog_parks_stops',
      name,
      area,
      access: 'confirm',
      source: 'Map search only',
      mapsQuery,
      note: 'Map search only. Confirm the stop before you go. Keep dogs leashed unless the place you confirm says otherwise. This guide does not publish hours or a drive time, and it does not score this stop.',
    }),
  );
}

export function petTrailStops(category: string | null | undefined, scope?: string | null): PetTrailStop[] {
  const houses = housesFor(normalizePetScope(scope));
  const selected = normalizePetCategory(category);
  const stops =
    selected === 'watershed_no_dogs' ? watershedStops() : selected === 'dog_parks_stops' ? dogParkStops() : leashedStops(houses);
  return stops.filter((item) => item.category === selected);
}

export function pawSeasonTips(season: string | null | undefined): readonly string[] {
  const selected = normalizePawSeason(season);
  const tips = selected === 'warm' ? WARM_PAW_TIPS : WINTER_PAW_TIPS;
  return tips.map((tip) => requireSafe(tip, `paw-${selected}`));
}

export function watershedWarningText(): string {
  return requireSafe([PROVO_LEASH_CONTRAST, WATERSHED_DOG_BAN, WATERSHED_VISITOR_NOTE].join(' '), 'watershed-warning');
}

export function formatPetBrief(guide: PetStayGuideDraft): string {
  const lines: string[] = [guide.title, guide.stayLabel, '', 'PUBLISHED PET RULE'];
  for (const policy of guide.policies) {
    lines.push(`${policy.name}: ${policy.rule}`, policy.grounds, '');
  }
  lines.push(guide.askNora, guide.holdLine, '', 'WATERSHED WARNING', guide.watershedWarning, '', `TRAILS — ${guide.categoryLabel}`);
  for (const trail of guide.stops) {
    lines.push(trail.name, trail.area, trail.accessLabel, trail.note, `Source: ${trail.source}`, trail.mapsUrl, '');
  }
  lines.push(`PAWS — ${guide.seasonLabel}`);
  for (const tip of guide.seasonTips) lines.push(`• ${tip}`);
  lines.push('', 'PACKING CHECKLIST');
  for (const item of guide.pack) {
    lines.push(`${item.packed ? '[x]' : '[ ]'} ${item.label} — ${item.detail}`);
  }
  lines.push('', PET_BRIEF_CLOSE);
  return lines.join('\n').trim();
}

export function petStayGuide(input: PetStayGuideInput = {}): PetStayGuide {
  const scope = normalizePetScope(input.house);
  const category = normalizePetCategory(input.category);
  const season = normalizePawSeason(input.season);
  const packedIds = normalizePacked(input.packed);
  const categoryMeta = PET_TRAIL_CATEGORIES.find((item) => item.id === category);
  const seasonMeta = PAW_SEASONS.find((item) => item.id === season);
  if (!categoryMeta || !seasonMeta) throw new Error('Pet stay guide filters are missing.');
  const draft: PetStayGuideDraft = {
    scope,
    stayLabel: stayLabel(scope),
    title: PET_GUIDE_TITLE,
    askNora: requireSafe(PET_ASK_NORA, 'nora'),
    holdLine: requireSafe(PET_HOLD_LINE, 'hold'),
    watershedWarning: watershedWarningText(),
    policies: petHousePolicies(scope),
    category,
    categoryLabel: categoryMeta.label,
    stops: petTrailStops(category, scope),
    season,
    seasonLabel: seasonMeta.label,
    seasonTips: pawSeasonTips(season),
    pack: PET_PACK_ITEMS.map((item) => ({ ...item, packed: packedIds.includes(item.id) })),
  };
  const guide: PetStayGuide = { ...draft, brief: requireSafe(formatPetBrief(draft), 'brief') };
  const errors = petStayViolations(guide);
  if (errors.length > 0) throw new Error(`Pet stay guide failed its own check (${errors.join(', ')}).`);
  return guide;
}

export function petTravelBrief(input: PetStayGuideInput = {}): string {
  return petStayGuide(input).brief;
}

export function petStayViolations(guide: PetStayGuide): string[] {
  const errors: string[] = [];
  const blob = JSON.stringify(guide);
  const { brief, ...draft } = guide;
  if (SECRET.test(blob)) errors.push('secret');
  if (RATINGS.test(blob)) errors.push('rating');
  if (BOOKING.test(blob)) errors.push('booking');
  if (DRIVE_TIME.test(blob)) errors.push('drive-time');
  if (SOAKS.test(blob)) errors.push('amenity-leak');
  if (OFF_LEASH.test(blob)) errors.push('off-leash');
  if (/\bminutes?\b/i.test(blob)) errors.push('minutes');
  if (brief !== formatPetBrief(draft)) errors.push('brief');
  if (!brief.startsWith(PET_GUIDE_TITLE) || !brief.endsWith(PET_BRIEF_CLOSE)) errors.push('brief-frame');
  if (guide.askNora !== PET_ASK_NORA || !brief.includes(PET_ASK_NORA)) errors.push('nora');
  if (guide.holdLine !== PET_HOLD_LINE || !brief.includes(PET_HOLD_LINE)) errors.push('hold');
  if (guide.watershedWarning !== watershedWarningText() || !brief.includes(WATERSHED_DOG_BAN)) errors.push('watershed');
  if (/Provo Canyon[^.]*prohibit/i.test(guide.watershedWarning)) errors.push('provo-ban');
  if (guide.title !== PET_GUIDE_TITLE) errors.push('title');

  const water = houseRules('river').find((rule) => rule.id === 'river')?.text ?? '';
  const us189 = vivianUsesUs189();
  for (const policy of guide.policies) {
    const published = petRule(policy.house);
    if (!published || policy.rule !== published) errors.push(`rule:${policy.house}`);
    if (policy.name !== HOUSE_NAME[policy.house]) errors.push(`name:${policy.house}`);
    const yard = amenity(policy.house, /\bfenced yard\b/i);
    if (yard && !policy.grounds.includes(yard)) errors.push(`fence-missing:${policy.house}`);
    if (!yard && !/does not publish a fenced yard/i.test(policy.grounds)) errors.push(`fence-gap:${policy.house}`);
    if (yard && /does not publish a fenced yard/i.test(policy.grounds)) errors.push(`fence-denial:${policy.house}`);
    if (policy.house === 'river') {
      if (!policy.grounds.includes(water)) errors.push('river-rule');
      if (/is not on the Provo River/i.test(policy.grounds)) errors.push('river-denial');
    } else if (policy.grounds.includes(water) || /is not on the Provo River/i.test(policy.grounds) === false) {
      errors.push(`river-frontage:${policy.house}`);
    }
    if ((policy.house === 'river' || policy.house === 'ranch') && !/deer and moose/i.test(policy.grounds)) {
      errors.push(`wildlife:${policy.house}`);
    }
    if ((policy.house === 'river' || policy.house === 'ranch') && us189 && !/\bUS-189\b/.test(policy.grounds)) {
      errors.push(`us189:${policy.house}`);
    }
    if (policy.house === 'lindon' && /\bUS-189\b/.test(policy.grounds)) errors.push('lindon-us189');
    if (!/leashed/i.test(policy.grounds) || !/never leave pets unattended outside/i.test(policy.grounds)) {
      errors.push(`leash:${policy.house}`);
    }
    if (policy.house === 'lindon' && !/supervised yard breaks in the valley/i.test(policy.grounds)) errors.push('lindon-yard');
    if (!brief.includes(policy.rule) || !brief.includes(policy.grounds)) errors.push(`brief-policy:${policy.house}`);
  }

  const expectedHouses = housesFor(guide.scope);
  if (guide.policies.map((policy) => policy.house).join() !== expectedHouses.join()) errors.push('scope');

  if (guide.season === 'winter' && guide.seasonTips.join('\n') !== WINTER_PAW_TIPS.join('\n')) errors.push('winter-tips');
  if (guide.season === 'warm' && guide.seasonTips.join('\n') !== WARM_PAW_TIPS.join('\n')) errors.push('warm-tips');
  if (guide.season === 'winter' && /foxtail|hot valley pavement/i.test(guide.seasonTips.join('\n'))) errors.push('winter-mix');
  if (guide.season === 'warm' && /ice-melt/i.test(guide.seasonTips.join('\n'))) errors.push('warm-mix');

  const packIds = guide.pack.map((item) => item.id);
  if (packIds.join() !== PET_PACK_ITEMS.map((item) => item.id).join()) errors.push('pack-ids');
  for (const item of guide.pack) {
    const mark = `${item.packed ? '[x]' : '[ ]'} ${item.label}`;
    if (!brief.includes(mark)) errors.push(`pack:${item.id}`);
  }

  for (const trail of guide.stops) {
    if (trail.category !== guide.category) errors.push(`category:${trail.id}`);
    if (trail.mapsUrl !== googleMapsSearchUrl(trail.mapsQuery)) errors.push(`maps:${trail.id}`);
    if (!brief.includes(trail.mapsUrl) || !brief.includes(trail.note)) errors.push(`brief-stop:${trail.id}`);
    const url = new URL(trail.mapsUrl);
    if (`${url.origin}${url.pathname}` !== 'https://www.google.com/maps/search/') errors.push(`maps-shape:${trail.id}`);
  }
  if (guide.category === 'leashed_canyon_valley') {
    const ids = guide.stops.map((trail) => trail.id);
    if (!ids.includes('provo-river-parkway') || !ids.includes('vivian-lower-canyon') || !ids.includes('lindon-valley-corridors')) {
      errors.push('leashed-set');
    }
    if (guide.stops.some((trail) => trail.access !== 'leashed')) errors.push('leashed-access');
  }
  if (guide.category === 'watershed_no_dogs') {
    const ids = guide.stops.map((trail) => trail.id);
    for (const id of ['big-cottonwood', 'little-cottonwood', 'parleys-watershed', 'city-creek-watershed']) {
      if (!ids.includes(id)) errors.push(`watershed-set:${id}`);
    }
    if (guide.stops.some((trail) => trail.access !== 'prohibited' || !/prohibit/i.test(trail.note))) errors.push('watershed-access');
  }
  if (guide.category === 'dog_parks_stops') {
    if (guide.stops.some((trail) => trail.access !== 'confirm' || trail.source !== 'Map search only')) errors.push('park-access');
    if (guide.stops.some((trail) => /\b\d{1,2}:\d{2}\b/.test(trail.note))) errors.push('park-hours');
  }

  return errors;
}
