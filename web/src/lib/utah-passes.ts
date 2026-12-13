/**
 * Utah permits, licenses, and timed-pass prep for a Provo Canyon stay.
 *
 * Minutes, corridors, and seasonal-road wording come from `canyon-map`.
 * House lines come from `house-catalog`. The fishing-license boundary is the
 * close of the Provo River guide note. Cave, Sundance, and Mighty 5 links come
 * from the excursion catalog. This module quotes no fees and never touches the DOM.
 */

import {
  CANYON_LIVE_PORTALS,
  CANYON_PINS,
  TRAVEL_ORIGINS,
  type MapPin,
} from './canyon-map';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';
import { DWR_LICENSE_NOTE, DWR_LICENSE_URL } from './provo-river-guide';
import { excursionById, googleMapsSearchUrl } from './utah-excursions';

export const PASSES_STORAGE_PREFIX = 'uml-utah-passes-v1';

export const PASSES_SHEET_HEADING = 'Group Pass & Reservation Prep Sheet';

export const PASSES_SHEET_CLOSE =
  'Copy this into the group text. This sheet quotes no fees and does not hold a reservation.';

export const PASSES_HONESTY =
  'This guide quotes no fees. It does not hold a reservation, a timed entry, a lift ticket, or a payment. Confirm the current rule on the official page before you go. Naming a pass here is not a promise of availability.';

export const PASSES_EMPTY_PLAN =
  'No outings selected. Choose the passes to arrange before the drive.';

export const LICENSE_BOUNDARY =
  'This stay does not include a license. This page does not sell one and does not quote a fee.';

export const FISHING_OPTIONS = 'DWR publishes 1-day, 3-day, 7-day, or annual options.';

export const FISHING_TACKLE =
  'Verify Middle vs Lower Provo tackle regulations in the official Utah Fishing Guidebook before casting.';

export const SUNDANCE_AHEAD =
  'Lift tickets, rentals, and ski or ride school reservations are strongly advised in advance for winter weekends and holiday weeks.';

export const SUNDANCE_RECIPROCITY =
  "Confirm Ikon or Mountain Collective reciprocity on Sundance's official site.";

export const ALPINE_TRAILHEADS =
  'An American Fork Canyon fee station day-use pass, or an America the Beautiful interagency pass, covers Cascade Springs, Tibble Fork, and Timpooneke.';

export const ALPINE_NO_MINUTE =
  'The canyon map publishes no minute for the Alpine Loop summit, American Fork Canyon, Cascade Springs, Tibble Fork, or Timpooneke, so no minute is shown.';

export const CAVE_NO_MINUTE =
  'The canyon map publishes no minute for Timpanogos Cave or American Fork Canyon, so no minute is shown.';

export const JORDANELLE_NO_MINUTE =
  'The canyon map publishes no minute for Jordanelle State Park, so no minute is shown.';

export const PARKS_NO_MINUTE =
  'The canyon map publishes no minute for Arches, Canyonlands, Capitol Reef, Bryce Canyon, or Zion, so no minute is shown.';

export const ATB_NOT_STATE_PARK =
  'An America the Beautiful interagency pass covers federal lands. It does not replace a Utah State Parks day-use pass.';

export const TIMED_ENTRY_RULE =
  'Confirm any seasonal timed-entry rules directly on Recreation.gov before driving.';

export const RECREATION_GOV_URL = 'https://www.recreation.gov/';

export const ATB_PASS_URL = 'https://www.nps.gov/planyourvisit/passes.htm';

export const DEER_CREEK_PARK_URL = 'https://stateparks.utah.gov/parks/deer-creek/';

export const JORDANELLE_PARK_URL = 'https://stateparks.utah.gov/parks/jordanelle/';

export const UTAH_STATE_PARKS_URL = 'https://stateparks.utah.gov/';

export const DEFAULT_PASS_HOUSE = 'river' as const;

export const DEFAULT_PASS_RESIDENCY = 'visiting_out_of_state' as const;

export const PASS_HOUSE_IDS = ['river', 'ranch', 'lindon', 'together'] as const;

export type PassHouse = (typeof PASS_HOUSE_IDS)[number];

export const PASS_HOUSES = [
  { id: 'river', label: 'River', name: 'The River House' },
  { id: 'ranch', label: 'Ranch', name: 'The Ranch House' },
  { id: 'lindon', label: 'Lindon', name: 'The Lindon House' },
  { id: 'together', label: 'River + Ranch', name: 'River + Ranch' },
] as const satisfies readonly { id: PassHouse; label: string; name: string }[];

export const PASS_ACTIVITIES = [
  { id: 'provo_fishing', label: 'Provo River fly fishing', detail: 'DWR license' },
  { id: 'sundance_ski', label: 'Sundance Mountain Resort', detail: 'Lift tickets and lessons' },
  { id: 'alpine_loop', label: 'Alpine Loop Scenic Byway', detail: 'SR-92 day-use' },
  { id: 'deer_creek_boating', label: 'Deer Creek boating', detail: 'State park launch' },
  { id: 'timpanogos_cave', label: 'Timpanogos Cave', detail: 'Timed tour' },
  { id: 'state_parks', label: 'Deer Creek and Jordanelle', detail: 'State park day-use' },
  { id: 'national_parks', label: 'Southern Utah national parks', detail: 'Federal pass' },
] as const;

export type PassActivity = (typeof PASS_ACTIVITIES)[number]['id'];

export const PASS_RESIDENCIES = [
  { id: 'utah_resident', label: 'Utah resident' },
  { id: 'visiting_out_of_state', label: 'Visiting from out of state' },
] as const;

export type PassResidency = (typeof PASS_RESIDENCIES)[number]['id'];

export const PASS_CHECK_IDS = [
  'confirm-official',
  'dwr-license-12',
  'dwr-guidebook',
  'dwr-kids-under-12',
  'sundance-ahead',
  'sundance-reciprocity',
  'alpine-pass',
  'alpine-closure',
  'deer-creek-pass',
  'deer-creek-ais',
  'cave-reservation',
  'cave-trail',
  'state-park-pass',
  'state-park-ais',
  'atb-federal',
  'timed-entry',
] as const;

export type PassCheckId = (typeof PASS_CHECK_IDS)[number];

const CHECK_ACTIVITY = {
  'confirm-official': 'always',
  'dwr-license-12': 'provo_fishing',
  'dwr-guidebook': 'provo_fishing',
  'dwr-kids-under-12': 'provo_fishing',
  'sundance-ahead': 'sundance_ski',
  'sundance-reciprocity': 'sundance_ski',
  'alpine-pass': 'alpine_loop',
  'alpine-closure': 'alpine_loop',
  'deer-creek-pass': 'deer_creek_boating',
  'deer-creek-ais': 'deer_creek_boating',
  'cave-reservation': 'timpanogos_cave',
  'cave-trail': 'timpanogos_cave',
  'state-park-pass': 'state_parks',
  'state-park-ais': 'state_parks',
  'atb-federal': 'national_parks',
  'timed-entry': 'national_parks',
} as const satisfies Record<PassCheckId, PassActivity | 'always'>;

const SECRET =
  /\$|door\s*code|\bwi-?fi\b|\bwifi\b|\bpassword\b|801-|435-|\bbook now\b|\binstantly book\b|\binstant book\b|\bpay now\b/i;

const RATINGS =
  /\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?-star\b|\bstar rating\b|\brated\b|\breview score\b/i;

const BOOKING = /\bbook now\b|\binstantly book\b|\binstant book\b|\bpay now\b/i;

const FAKE_OPEN =
  /\bguaranteed\b|\balways available\b|\bavailability guaranteed\b|\btickets available\b|\binstant availability\b/i;

export type PassStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type PassLink = {
  label: string;
  href: string;
};

export type PassDrive = {
  house: HouseId;
  houseLabel: string;
  place: string;
  pinId: string;
  minutes: number;
  mapsQuery: string;
  mapsUrl: string;
  line: string;
};

export type PassBrief = {
  id: PassActivity;
  title: string;
  agency: string;
  summary: string;
  detail: string;
  season: string;
  drives: readonly PassDrive[];
  links: readonly PassLink[];
  noMinuteNote: string | null;
};

export type PassCheckItem = {
  id: PassCheckId;
  activity: PassActivity | 'always';
  label: string;
  detail: string;
};

export type PassProgress = {
  done: number;
  total: number;
  complete: boolean;
};

export type PassChecklistState = {
  house: PassHouse;
  checked: readonly PassCheckId[];
};

export type PassGuideInput = {
  house?: unknown;
  activities?: unknown;
  residency?: unknown;
  kidsUnder12?: unknown;
};

export type UtahPassesGuide = {
  house: PassHouse;
  houseLabel: string;
  houseNote: string;
  residency: PassResidency;
  residencyLabel: string;
  kidsUnder12: boolean;
  activities: readonly PassActivity[];
  passes: readonly PassBrief[];
  checklist: readonly PassCheckItem[];
  honesty: string;
  sheet: string;
};

export type UtahPassesView = Omit<UtahPassesGuide, 'sheet'>;

type Resolved = {
  house: PassHouse;
  residency: PassResidency;
  kidsUnder12: boolean;
  activities: readonly PassActivity[];
};

export function isPassHouse(value: unknown): value is PassHouse {
  return typeof value === 'string' && (PASS_HOUSE_IDS as readonly string[]).includes(value);
}

export function isPassActivity(value: unknown): value is PassActivity {
  return typeof value === 'string' && PASS_ACTIVITIES.some((item) => item.id === value);
}

export function isPassResidency(value: unknown): value is PassResidency {
  return typeof value === 'string' && PASS_RESIDENCIES.some((item) => item.id === value);
}

export function isPassCheckId(value: unknown): value is PassCheckId {
  return typeof value === 'string' && (PASS_CHECK_IDS as readonly string[]).includes(value);
}

export function requirePassHouse(value: unknown): PassHouse {
  if (isPassHouse(value)) return value;
  throw new Error(`House ${String(value)} is not in the portfolio.`);
}

export function passHouseLabel(house: PassHouse): string {
  const row = PASS_HOUSES.find((item) => item.id === house);
  if (!row) throw new Error(`House ${house} is not in the portfolio.`);
  return row.name;
}

export function passResidencyLabel(residency: PassResidency): string {
  const row = PASS_RESIDENCIES.find((item) => item.id === residency);
  if (!row) throw new Error(`Missing residency ${residency}.`);
  return row.label;
}

export function normalizePassResidency(value: unknown): PassResidency {
  return isPassResidency(value) ? value : DEFAULT_PASS_RESIDENCY;
}

export function normalizePassActivities(value: unknown): PassActivity[] {
  if (!Array.isArray(value)) return [];
  return PASS_ACTIVITIES.map((item) => item.id).filter((id) => value.includes(id));
}

export function normalizeKidsUnder12(value: unknown): boolean {
  return value === true;
}

/** River, then Ranch, when the stay is the canyon compound. Lindon stays its own house. */
export function passScopeHouses(house: PassHouse): readonly HouseId[] {
  const id = requirePassHouse(house);
  if (id === 'together') return ['river', 'ranch'];
  return [id];
}

export function passesStorageKey(house: PassHouse): string {
  return `${PASSES_STORAGE_PREFIX}:${requirePassHouse(house)}`;
}

export function passMapsSearchUrl(query: string): string {
  return googleMapsSearchUrl(query);
}

export function kidsLicenseSentence(kidsUnder12: boolean): string {
  if (kidsUnder12) {
    return 'Children under 12 in this group are not asked for a license on this page. Verify the current age rule in the official Utah Fishing Guidebook before anyone casts.';
  }
  return 'Verify the current age rule in the official Utah Fishing Guidebook before anyone casts.';
}

export function aisLaunchSentence(residency: PassResidency): string {
  if (residency === 'visiting_out_of_state') {
    return 'Out-of-state trailered or motorized watercraft need the mandatory Aquatic Invasive Species (AIS) education course and an inspection or decontamination check before launching.';
  }
  return 'A boat registered outside Utah still needs the mandatory Aquatic Invasive Species (AIS) education course and an inspection or decontamination check before launching. Confirm the current resident steps on the DWR site.';
}

export function passCheckIdsFor(activities: readonly PassActivity[], kidsUnder12: boolean): PassCheckId[] {
  const ids: PassCheckId[] = ['confirm-official'];
  if (activities.includes('provo_fishing')) {
    ids.push('dwr-license-12', 'dwr-guidebook');
    if (kidsUnder12) ids.push('dwr-kids-under-12');
  }
  if (activities.includes('sundance_ski')) ids.push('sundance-ahead', 'sundance-reciprocity');
  if (activities.includes('alpine_loop')) ids.push('alpine-pass', 'alpine-closure');
  if (activities.includes('deer_creek_boating')) ids.push('deer-creek-pass', 'deer-creek-ais');
  if (activities.includes('timpanogos_cave')) ids.push('cave-reservation', 'cave-trail');
  if (activities.includes('state_parks')) ids.push('state-park-pass', 'state-park-ais');
  if (activities.includes('national_parks')) ids.push('atb-federal', 'timed-entry');
  return ids;
}

export function sanitizeChecked(value: unknown): PassCheckId[] {
  const raw = Array.isArray(value) ? value : [];
  return PASS_CHECK_IDS.filter((id) => raw.includes(id));
}

export function togglePassCheck(checked: readonly string[], id: string): PassCheckId[] {
  const current = sanitizeChecked(checked);
  if (!isPassCheckId(id)) return current;
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return sanitizeChecked([...next]);
}

export function passProgress(items: readonly { id: string }[], checked: readonly string[]): PassProgress {
  const ids = items.map((item) => item.id);
  const done = ids.filter((id) => checked.includes(id)).length;
  return { done, total: ids.length, complete: ids.length > 0 && done === ids.length };
}

export function loadPassChecklist(store: PassStore | null | undefined, house: PassHouse): PassChecklistState {
  const id = requirePassHouse(house);
  if (!store) return { house: id, checked: [] };
  let raw: string | null;
  try {
    raw = store.getItem(passesStorageKey(id));
  } catch {
    return { house: id, checked: [] };
  }
  if (!raw) return { house: id, checked: [] };
  try {
    return { house: id, checked: sanitizeChecked(readChecked(JSON.parse(raw))) };
  } catch {
    return { house: id, checked: [] };
  }
}

export function savePassChecklist(
  store: PassStore | null | undefined,
  house: PassHouse,
  checked: readonly string[],
): PassChecklistState {
  const state = { house: requirePassHouse(house), checked: sanitizeChecked(checked) };
  if (!store) return state;
  try {
    store.setItem(passesStorageKey(state.house), JSON.stringify(state.checked));
  } catch {
    // Quota and private mode stay in memory.
  }
  return state;
}

export function resetPassChecklist(store: PassStore | null | undefined, house: PassHouse): PassChecklistState {
  const id = requirePassHouse(house);
  if (store) {
    try {
      store.removeItem(passesStorageKey(id));
    } catch {
      // A locked store still clears the in-memory list.
    }
  }
  return { house: id, checked: [] };
}

export function passHouseNote(house: PassHouse): string {
  const id = requirePassHouse(house);
  const vivian = pinById('vivian');
  const ranch = pinById('ranch');
  const lindon = pinById('lindon');
  if (id === 'river') {
    return text(
      'The River House is the Provo River doorstep at Vivian Park.',
      vivian.note,
      houseProfile('river').setting,
      canyonMinutes('river'),
    );
  }
  if (id === 'ranch') {
    return text(
      'The Ranch House is in the Lindon foothills, minutes from Sundance and Deer Creek.',
      ranch.note,
      houseProfile('ranch').setting,
      canyonMinutes('ranch'),
    );
  }
  if (id === 'lindon') {
    return text(
      'The Lindon House is a Utah Valley base between American Fork Canyon and SR-92 to the north and Provo Canyon to the east.',
      lindon.note,
      houseProfile('lindon').setting,
      canyonMinutes('lindon'),
      'The canyon map publishes no minute for American Fork Canyon or Timpanogos Cave, so no minute is shown.',
    );
  }
  return text(
    'River + Ranch canyon compound.',
    'The River House is the Provo River doorstep at Vivian Park.',
    vivian.note,
    'The Ranch House is in the Lindon foothills, minutes from Sundance and Deer Creek.',
    ranch.note,
    houseProfile('river').setting,
    houseProfile('ranch').setting,
    canyonMinutes('river'),
    canyonMinutes('ranch'),
  );
}

export function formatGroupPassSheet(guide: UtahPassesView, checked: readonly string[] = []): string {
  const done = new Set(sanitizeChecked(checked));
  const lines = [
    PASSES_SHEET_HEADING,
    guide.houseLabel,
    guide.residencyLabel,
    `Kids under 12 joining: ${guide.kidsUnder12 ? 'yes' : 'no'}`,
    '',
    'HOUSE',
    guide.houseNote,
    '',
    guide.honesty,
    '',
    'PLANNED',
  ];
  if (guide.passes.length === 0) {
    lines.push(PASSES_EMPTY_PLAN);
  } else {
    for (const pass of guide.passes) lines.push(pass.title);
    lines.push('', 'GUIDANCE');
    for (const pass of guide.passes) {
      lines.push(pass.title, `Agency: ${pass.agency}`, pass.summary, pass.detail, pass.season);
      if (pass.noMinuteNote) lines.push(pass.noMinuteNote);
      for (const drive of pass.drives) lines.push(drive.line, drive.mapsUrl);
      for (const item of pass.links) lines.push(`${item.label}: ${item.href}`);
      lines.push('');
    }
  }
  lines.push('CHECKLIST');
  for (const item of guide.checklist) {
    const mark = done.has(item.id) ? '[x]' : '[ ]';
    lines.push(`${mark} ${item.label} — ${item.detail}`);
  }
  lines.push('', PASSES_SHEET_CLOSE);
  return lines.join('\n').trim();
}

export function buildUtahPassesGuide(input: PassGuideInput = {}): UtahPassesGuide {
  assertLicenseBoundary();
  const house = input.house == null ? DEFAULT_PASS_HOUSE : requirePassHouse(input.house);
  const profile: Resolved = {
    house,
    residency: normalizePassResidency(input.residency),
    kidsUnder12: normalizeKidsUnder12(input.kidsUnder12),
    activities: normalizePassActivities(input.activities),
  };
  const view: UtahPassesView = {
    house,
    houseLabel: passHouseLabel(house),
    houseNote: passHouseNote(house),
    residency: profile.residency,
    residencyLabel: passResidencyLabel(profile.residency),
    kidsUnder12: profile.kidsUnder12,
    activities: profile.activities,
    passes: profile.activities.map((id) => briefFor(id, profile)),
    checklist: checklistItems(profile),
    honesty: PASSES_HONESTY,
  };
  return { ...view, sheet: formatGroupPassSheet(view) };
}

export function utahPassesViolations(guide: UtahPassesGuide): string[] {
  const errors: string[] = [];
  const marked = formatGroupPassSheet(guide, PASS_CHECK_IDS);
  for (const blob of [JSON.stringify(guide), marked]) {
    keep(errors, 'secret', !SECRET.test(blob));
    keep(errors, 'rating', !RATINGS.test(blob));
    keep(errors, 'booking', !BOOKING.test(blob));
    keep(errors, 'availability', !FAKE_OPEN.test(blob));
  }
  keep(errors, 'sheet', guide.sheet === formatGroupPassSheet(guide));
  keep(errors, 'heading', guide.sheet.startsWith(PASSES_SHEET_HEADING));
  keep(errors, 'close', guide.sheet.endsWith(PASSES_SHEET_CLOSE));
  keep(errors, 'honesty', guide.honesty === PASSES_HONESTY && guide.sheet.includes(PASSES_HONESTY));
  keep(errors, 'label', guide.houseLabel === passHouseLabel(guide.house));
  keep(errors, 'residency-label', guide.residencyLabel === passResidencyLabel(guide.residency));
  keep(
    errors,
    'activity-order',
    guide.activities.join() === PASS_ACTIVITIES.map((item) => item.id).filter((id) => guide.activities.includes(id)).join(),
  );
  keep(errors, 'pass-ids', guide.passes.map((pass) => pass.id).join() === guide.activities.join());
  keep(
    errors,
    'checks',
    guide.checklist.map((item) => item.id).join() === passCheckIdsFor(guide.activities, guide.kidsUnder12).join(),
  );
  const seen = new Set<string>();
  for (const item of guide.checklist) {
    keep(errors, `check-known-${item.id}`, isPassCheckId(item.id));
    keep(errors, `check-dup-${item.id}`, !seen.has(item.id));
    seen.add(item.id);
    keep(errors, `check-activity-${item.id}`, item.activity === CHECK_ACTIVITY[item.id]);
  }
  const scope = passScopeHouses(guide.house);
  for (const id of scope) {
    keep(errors, `setting-${id}`, guide.houseNote.includes(houseProfile(id).setting));
    for (const pinId of ['vivian', 'sundance', 'deercreek'] as const) {
      keep(errors, `${pinId}-${id}`, noteHasMinute(guide.houseNote, id, pinId));
    }
  }
  if (guide.house !== 'lindon') {
    keep(errors, 'lindon-setting', !guide.houseNote.includes(houseProfile('lindon').setting));
  }
  const aquatics = guide.houseNote.includes('Aquatics Center');
  keep(errors, 'aquatics', aquatics === (guide.house === 'lindon'));
  if (guide.house === 'river' || guide.house === 'together') {
    keep(errors, 'river-place', guide.houseNote.includes('Provo River doorstep') && guide.houseNote.includes('Vivian Park'));
  }
  if (guide.house === 'ranch' || guide.house === 'together') {
    keep(
      errors,
      'ranch-place',
      guide.houseNote.includes('Lindon foothills') &&
        guide.houseNote.includes('minutes from Sundance and Deer Creek'),
    );
  }
  keep(errors, 'ranch-doorstep', guide.house === 'together' || guide.house === 'river' || !guide.houseNote.includes('Provo River doorstep'));
  if (guide.house === 'lindon') {
    keep(
      errors,
      'lindon-place',
      guide.houseNote.includes('Utah Valley') &&
        guide.houseNote.includes('American Fork Canyon') &&
        guide.houseNote.includes('SR-92') &&
        guide.houseNote.includes('Provo Canyon'),
    );
  }
  keep(errors, 'compound', guide.house !== 'together' || guide.houseNote.includes('River + Ranch canyon compound'));
  for (const pass of guide.passes) {
    keep(errors, `https-${pass.id}`, pass.links.every((item) => item.href.startsWith('https://')));
    for (const drive of pass.drives) {
      const pin = CANYON_PINS.find((row) => row.id === drive.pinId);
      keep(errors, `drive-scope-${pass.id}-${drive.house}`, scope.includes(drive.house));
      keep(errors, `drive-pin-${drive.pinId}`, Boolean(pin));
      if (pin) {
        keep(errors, `drive-minutes-${drive.pinId}-${drive.house}`, drive.minutes === pin.minutes[drive.house]);
        keep(errors, `drive-query-${drive.pinId}`, drive.mapsQuery === pin.mapsQuery);
      }
      keep(errors, `drive-maps-${drive.pinId}`, drive.mapsUrl === passMapsSearchUrl(drive.mapsQuery) && drive.mapsUrl.startsWith('https://'));
      keep(errors, `drive-line-${drive.pinId}-${drive.house}`, drive.line.includes(String(drive.minutes)));
    }
  }
  keep(errors, 'fishing-options', includesActivity(guide, 'provo_fishing', FISHING_OPTIONS));
  keep(errors, 'fishing-tackle', includesActivity(guide, 'provo_fishing', FISHING_TACKLE));
  keep(errors, 'fishing-age', includesActivity(guide, 'provo_fishing', 'age 12 and older'));
  keep(errors, 'fishing-boundary', includesActivity(guide, 'provo_fishing', LICENSE_BOUNDARY));
  keep(errors, 'fishing-lower', includesActivity(guide, 'provo_fishing', 'Lower Provo planning starts at Vivian Park'));
  keep(errors, 'fishing-middle', includesActivity(guide, 'provo_fishing', 'Middle Provo access on this map is the Deer Creek pin'));
  if (guide.activities.includes('provo_fishing')) {
    const fishing = passJson(guide, 'provo_fishing');
    if (guide.kidsUnder12) {
      keep(errors, 'fishing-kids', fishing.includes('Children under 12 in this group are not asked for a license on this page'));
    } else {
      keep(errors, 'fishing-kids-quiet', !fishing.includes('Children under 12'));
    }
    keep(errors, 'fishing-drives', driveCount(guide, 'provo_fishing') === scope.length * 2);
  } else {
    keep(errors, 'fishing-leak', !JSON.stringify(guide.passes).includes(FISHING_OPTIONS));
  }
  if (guide.activities.includes('sundance_ski')) {
    const blob = passJson(guide, 'sundance_ski');
    keep(errors, 'sundance-ahead', blob.includes(SUNDANCE_AHEAD));
    keep(errors, 'sundance-reciprocity', blob.includes(SUNDANCE_RECIPROCITY));
    keep(errors, 'sundance-private', blob.includes('does not take the place of a Sundance lift ticket'));
    keep(errors, 'sundance-winter', blob.includes(originById('sundance-origin').winterNote));
    keep(errors, 'sundance-loop', blob.includes(portalById('alpine-loop').detail));
    keep(errors, 'sundance-drives', driveCount(guide, 'sundance_ski') === scope.length);
  } else {
    keep(errors, 'sundance-leak', !JSON.stringify(guide.passes).includes('Ikon or Mountain Collective'));
  }
  if (guide.activities.includes('alpine_loop')) {
    const blob = passJson(guide, 'alpine_loop');
    keep(errors, 'alpine-portal', blob.includes(portalById('alpine-loop').detail));
    keep(errors, 'alpine-trailheads', blob.includes(ALPINE_TRAILHEADS));
    keep(errors, 'alpine-closure', blob.includes('typically late fall through late spring'));
    keep(errors, 'alpine-forest', blob.includes('Uinta-Wasatch-Cache'));
    keep(errors, 'alpine-minute', blob.includes(ALPINE_NO_MINUTE));
    keep(errors, 'alpine-drives', driveCount(guide, 'alpine_loop') === 0);
  } else {
    keep(errors, 'alpine-leak', !JSON.stringify(guide.passes).includes('Timpooneke'));
  }
  if (guide.activities.includes('deer_creek_boating')) {
    const blob = passJson(guide, 'deer_creek_boating');
    keep(errors, 'deer-ais', blob.includes(aisLaunchSentence(guide.residency)));
    keep(errors, 'deer-ais-other', !blob.includes(aisLaunchSentence(otherResidency(guide.residency))));
    keep(errors, 'deer-atb', blob.includes(ATB_NOT_STATE_PARK));
    keep(errors, 'deer-jordanelle', !blob.includes('Jordanelle'));
    keep(errors, 'deer-fee', blob.includes('does not quote a day-use fee'));
    keep(errors, 'deer-boat', blob.includes('does not reserve a boat'));
    keep(errors, 'deer-drives', driveCount(guide, 'deer_creek_boating') === scope.length);
  }
  if (guide.activities.includes('timpanogos_cave')) {
    const blob = passJson(guide, 'timpanogos_cave');
    keep(errors, 'cave-may', blob.includes('May through October'));
    keep(errors, 'cave-fall', blob.includes('late spring through fall'));
    keep(errors, 'cave-advance', blob.includes('in advance'));
    keep(errors, 'cave-trail', blob.includes('strenuous paved uphill'));
    keep(errors, 'cave-price', blob.includes('No ticket price is quoted here'));
    keep(errors, 'cave-minute', blob.includes(CAVE_NO_MINUTE));
    keep(errors, 'cave-drives', driveCount(guide, 'timpanogos_cave') === 0);
    if (guide.kidsUnder12) {
      keep(errors, 'cave-kids', blob.includes('Children under 12 walk the same strenuous paved uphill trail'));
    } else {
      keep(errors, 'cave-kids-quiet', !blob.includes('Children under 12'));
    }
  } else {
    keep(errors, 'cave-leak', !JSON.stringify(guide.passes).includes('strenuous paved uphill'));
  }
  if (guide.activities.includes('state_parks')) {
    const blob = passJson(guide, 'state_parks');
    keep(errors, 'state-ais', blob.includes(aisLaunchSentence(guide.residency)));
    keep(errors, 'state-ais-other', !blob.includes(aisLaunchSentence(otherResidency(guide.residency))));
    keep(errors, 'state-atb', blob.includes(ATB_NOT_STATE_PARK));
    keep(errors, 'state-jordanelle', blob.includes(JORDANELLE_NO_MINUTE));
    keep(errors, 'state-fee', blob.includes('does not quote a day-use fee'));
    keep(errors, 'state-drives', driveCount(guide, 'state_parks') === scope.length);
    keep(errors, 'state-pin', (guide.passes.find((pass) => pass.id === 'state_parks')?.drives ?? []).every((drive) => drive.pinId === 'deercreek'));
  } else if (!guide.activities.includes('deer_creek_boating')) {
    keep(errors, 'state-leak', !JSON.stringify(guide).includes('Jordanelle'));
  }
  if (guide.activities.includes('national_parks')) {
    const blob = passJson(guide, 'national_parks');
    keep(errors, 'parks-atb', blob.includes('America the Beautiful'));
    keep(errors, 'parks-timed', blob.includes(TIMED_ENTRY_RULE));
    keep(errors, 'parks-hours', blob.includes('several hours each way'));
    keep(errors, 'parks-minute', blob.includes(PARKS_NO_MINUTE));
    keep(errors, 'parks-live', blob.includes('does not promise a live drive time'));
    keep(errors, 'parks-drives', driveCount(guide, 'national_parks') === 0);
    for (const name of ['Arches', 'Canyonlands', 'Capitol Reef', 'Bryce Canyon', 'Zion']) {
      keep(errors, `park-${name}`, blob.includes(name));
    }
  }
  return errors;
}

function assertLicenseBoundary(): void {
  if (!DWR_LICENSE_NOTE.endsWith(LICENSE_BOUNDARY)) {
    throw new Error('DWR license note no longer ends with the shared boundary.');
  }
}

function keep(errors: string[], code: string, ok: boolean): void {
  if (!ok) errors.push(code);
}

function otherResidency(residency: PassResidency): PassResidency {
  return residency === 'utah_resident' ? 'visiting_out_of_state' : 'utah_resident';
}

function passJson(guide: UtahPassesGuide, id: PassActivity): string {
  const pass = guide.passes.find((item) => item.id === id);
  return pass ? JSON.stringify(pass) : '';
}

function includesActivity(guide: UtahPassesGuide, id: PassActivity, phrase: string): boolean {
  const selected = guide.activities.includes(id);
  const blob = passJson(guide, id);
  return selected ? blob.includes(phrase) : !JSON.stringify(guide.passes).includes(phrase);
}

function driveCount(guide: UtahPassesGuide, id: PassActivity): number {
  return guide.passes.find((pass) => pass.id === id)?.drives.length ?? -1;
}

function noteHasMinute(note: string, house: HouseId, pinId: string): boolean {
  const pin = pinById(pinId);
  return note.includes(`${pin.name} ${pin.minutes[house]}`);
}

function readChecked(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'object' && value !== null && 'checked' in value) {
    const checked = (value as { checked?: unknown }).checked;
    if (Array.isArray(checked)) return checked;
  }
  return [];
}

function text(...parts: string[]): string {
  return parts.filter((part) => part.trim().length > 0).join(' ');
}

function pinById(id: string): MapPin {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function portalById(id: string) {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === id);
  if (!portal) throw new Error(`Canyon map is missing the ${id} portal.`);
  return portal;
}

function originById(id: string) {
  const origin = TRAVEL_ORIGINS.find((row) => row.id === id);
  if (!origin) throw new Error(`Canyon map is missing the ${id} origin.`);
  return origin;
}

function link(label: string, href: string): PassLink {
  if (!href.startsWith('https://')) throw new Error(`Link ${label} must use https.`);
  return { label, href };
}

function portalLink(id: string, label: string): PassLink {
  return link(label, portalById(id).href);
}

function linksFromExcursion(id: string): PassLink[] {
  const row = excursionById(id);
  if (!row) throw new Error(`Excursion catalog is missing ${id}.`);
  return row.links.map((item) => link(item.label, item.href));
}

function uniqueLinks(rows: readonly PassLink[]): PassLink[] {
  const seen = new Set<string>();
  const out: PassLink[] = [];
  for (const row of rows) {
    if (seen.has(row.href)) continue;
    seen.add(row.href);
    out.push(row);
  }
  return out;
}

function canyonMinutes(house: HouseId): string {
  const pins = [pinById('vivian'), pinById('sundance'), pinById('deercreek')];
  const body = pins.map((pin) => `${pin.name} ${pin.minutes[house]}`).join(', ');
  return `Published canyon-map minutes from ${passHouseLabel(house)}: ${body}.`;
}

function makeDrive(house: HouseId, pin: MapPin): PassDrive {
  const houseLabel = passHouseLabel(house);
  const minutes = pin.minutes[house];
  return {
    house,
    houseLabel,
    place: pin.name,
    pinId: pin.id,
    minutes,
    mapsQuery: pin.mapsQuery,
    mapsUrl: passMapsSearchUrl(pin.mapsQuery),
    line: `Published canyon-map minutes from ${houseLabel} to ${pin.name}: ${minutes}.`,
  };
}

function drivesFor(house: PassHouse, pinIds: readonly string[]): PassDrive[] {
  const pins = pinIds.map((id) => pinById(id));
  const drives: PassDrive[] = [];
  for (const id of passScopeHouses(house)) {
    for (const pin of pins) drives.push(makeDrive(id, pin));
  }
  return drives;
}

function activityTitle(id: PassActivity): string {
  const row = PASS_ACTIVITIES.find((item) => item.id === id);
  if (!row) throw new Error(`Missing activity ${id}.`);
  return row.label;
}

function briefFor(id: PassActivity, profile: Resolved): PassBrief {
  switch (id) {
    case 'provo_fishing':
      return fishingBrief(profile);
    case 'sundance_ski':
      return sundanceBrief(profile);
    case 'alpine_loop':
      return alpineBrief();
    case 'deer_creek_boating':
      return deerBrief(profile);
    case 'timpanogos_cave':
      return caveBrief(profile);
    case 'state_parks':
      return stateParksBrief(profile);
    case 'national_parks':
      return nationalBrief();
    default: {
      const never: never = id;
      throw new Error(`Missing pass ${never}.`);
    }
  }
}

function fishingBrief(profile: Resolved): PassBrief {
  const vivian = pinById('vivian');
  return {
    id: 'provo_fishing',
    title: activityTitle('provo_fishing'),
    agency: 'Utah Division of Wildlife Resources',
    summary: `${vivian.corridor}. ${vivian.note}`,
    detail: text(
      'A Utah Division of Wildlife Resources (DWR) fishing license is required for anglers age 12 and older.',
      FISHING_OPTIONS,
      kidsLicenseSentence(profile.kidsUnder12),
      FISHING_TACKLE,
      'On this canyon map, Lower Provo planning starts at Vivian Park.',
      'Middle Provo access on this map is the Deer Creek pin, upstream of Vivian Park.',
      'Named pullouts above the reservoir are not on the canyon map, so none are invented here.',
      'A license is not a river reading. The USGS hydrograph at Vivian Park is the published gauge.',
      LICENSE_BOUNDARY,
    ),
    season: 'Read the current Utah Fishing Guidebook before casting. This page does not publish a tackle table.',
    drives: drivesFor(profile.house, ['vivian', 'deercreek']),
    links: uniqueLinks([
      link('Utah Division of Wildlife Resources', DWR_LICENSE_URL),
      portalLink('usgs-vivian', 'USGS hydrograph at Vivian Park'),
    ]),
    noMinuteNote: null,
  };
}

function sundanceBrief(profile: Resolved): PassBrief {
  const pin = pinById('sundance');
  return {
    id: 'sundance_ski',
    title: activityTitle('sundance_ski'),
    agency: 'Sundance Mountain Resort',
    summary: `${pin.corridor}. ${pin.note}`,
    detail: text(
      'Sundance Mountain Resort is a private resort.',
      SUNDANCE_AHEAD,
      SUNDANCE_RECIPROCITY,
      'An America the Beautiful pass does not take the place of a Sundance lift ticket.',
      'This guide does not quote a ticket price and does not hold a reservation.',
    ),
    season: text(
      originById('sundance-origin').winterNote,
      portalById('alpine-loop').detail,
      'This guide does not report a live lift status.',
    ),
    drives: drivesFor(profile.house, ['sundance']),
    links: uniqueLinks([
      ...linksFromExcursion('sundance-stewart'),
      portalLink('sundance-cams', 'Sundance mountain report'),
    ]),
    noMinuteNote: null,
  };
}

function alpineBrief(): PassBrief {
  return {
    id: 'alpine_loop',
    title: activityTitle('alpine_loop'),
    agency: 'Uinta-Wasatch-Cache National Forest',
    summary:
      'SR-92, the Alpine Loop Scenic Byway, crosses the Uinta-Wasatch-Cache National Forest. The summit road into American Fork Canyon is not the year-round drive to Sundance.',
    detail: text(
      ALPINE_TRAILHEADS,
      'Confirm current acceptance at the fee station and on Recreation.gov.',
      'This guide does not quote a day-use fee.',
    ),
    season: text(
      portalById('alpine-loop').detail,
      'The upper Alpine Loop closure is typically late fall through late spring.',
      'Confirm it on the UDOT seasonal-roads page before a summit drive.',
      'This guide does not report live road status.',
      ALPINE_NO_MINUTE,
    ),
    drives: [],
    links: uniqueLinks([
      portalLink('alpine-loop', 'UDOT seasonal roads'),
      link('America the Beautiful pass', ATB_PASS_URL),
      link('Recreation.gov', RECREATION_GOV_URL),
    ]),
    noMinuteNote: ALPINE_NO_MINUTE,
  };
}

function deerBrief(profile: Resolved): PassBrief {
  const pin = pinById('deercreek');
  return {
    id: 'deer_creek_boating',
    title: activityTitle('deer_creek_boating'),
    agency: 'Utah State Parks',
    summary: `${pin.corridor}. ${pin.note}`,
    detail: text(
      'Deer Creek Reservoir is a Utah State Park.',
      'Deer Creek State Park has a signed marina and beach.',
      'A day-use arrangement stays with the park.',
      ATB_NOT_STATE_PARK,
      aisLaunchSentence(profile.residency),
      'Wind commonly builds through the afternoon.',
      'This guide does not quote a day-use fee, does not reserve a boat, and does not report a launch status.',
    ),
    season: 'This guide does not report a launch status. Morning is the calmer planning period on this reservoir.',
    drives: drivesFor(profile.house, ['deercreek']),
    links: uniqueLinks([
      link('Deer Creek State Park', DEER_CREEK_PARK_URL),
      link('Utah State Parks', UTAH_STATE_PARKS_URL),
      link('Utah Division of Wildlife Resources', DWR_LICENSE_URL),
    ]),
    noMinuteNote: null,
  };
}

function caveBrief(profile: Resolved): PassBrief {
  const kids = profile.kidsUnder12
    ? 'Children under 12 walk the same strenuous paved uphill trail. Read the National Park Service notes before you reserve a time for this group.'
    : '';
  return {
    id: 'timpanogos_cave',
    title: activityTitle('timpanogos_cave'),
    agency: 'National Park Service',
    summary:
      'Timpanogos Cave National Monument is in American Fork Canyon. The usual drive climbs from the Utah Valley side. The Alpine Loop summit from Sundance is a different, seasonal road.',
    detail: text(
      'The trail to the cave entrance is a strenuous paved uphill walk.',
      kids,
      'No ticket price is quoted here.',
      'This guide does not hold a reservation.',
      CAVE_NO_MINUTE,
    ),
    season:
      'Timpanogos Cave tours are published for May through October, late spring through fall. A timed cave tour reservation is required in advance through Recreation.gov. Months outside May through October sit outside the published tour season.',
    drives: [],
    links: linksFromExcursion('timpanogos-cave'),
    noMinuteNote: CAVE_NO_MINUTE,
  };
}

function stateParksBrief(profile: Resolved): PassBrief {
  return {
    id: 'state_parks',
    title: activityTitle('state_parks'),
    agency: 'Utah State Parks',
    summary: 'Deer Creek and Jordanelle are Utah State Parks. Deer Creek Reservoir is the reservoir on this canyon map.',
    detail: text(
      'A Utah State Parks day-use pass is the park credential for Deer Creek and Jordanelle.',
      ATB_NOT_STATE_PARK,
      aisLaunchSentence(profile.residency),
      JORDANELLE_NO_MINUTE,
      'This guide does not quote a day-use fee and does not report a launch status.',
    ),
    season: 'Confirm the current day-use rule and the AIS steps on the official state-park and DWR pages.',
    drives: drivesFor(profile.house, ['deercreek']),
    links: uniqueLinks([
      link('Deer Creek State Park', DEER_CREEK_PARK_URL),
      link('Jordanelle State Park', JORDANELLE_PARK_URL),
      link('Utah State Parks', UTAH_STATE_PARKS_URL),
      link('Utah Division of Wildlife Resources', DWR_LICENSE_URL),
    ]),
    noMinuteNote: JORDANELLE_NO_MINUTE,
  };
}

function nationalBrief(): PassBrief {
  return {
    id: 'national_parks',
    title: activityTitle('national_parks'),
    agency: 'National Park Service',
    summary:
      'Arches, Canyonlands, Capitol Reef, Bryce Canyon, and Zion can extend a Provo Canyon stay. They are multi-hour road pairs, not a short canyon outing.',
    detail: text(
      'An America the Beautiful pass covers federal entrance on those lands.',
      ATB_NOT_STATE_PARK,
      TIMED_ENTRY_RULE,
      'Approximate planning estimate.',
      'The drive is a multi-hour road trip, several hours each way.',
      'This guide does not promise a live drive time.',
      'This guide does not report live road status.',
      'This guide does not hold a timed entry.',
      PARKS_NO_MINUTE,
    ),
    season: TIMED_ENTRY_RULE,
    drives: [],
    links: uniqueLinks([
      link('America the Beautiful pass', ATB_PASS_URL),
      link('Recreation.gov', RECREATION_GOV_URL),
      ...linksFromExcursion('mighty-arches'),
      ...linksFromExcursion('mighty-capitol-reef'),
      ...linksFromExcursion('mighty-bryce'),
      ...linksFromExcursion('mighty-zion'),
    ]),
    noMinuteNote: PARKS_NO_MINUTE,
  };
}

function checklistItems(profile: Resolved): PassCheckItem[] {
  return passCheckIdsFor(profile.activities, profile.kidsUnder12).map((id) => {
    const copy = checkCopy(id, profile);
    return { id, activity: CHECK_ACTIVITY[id], label: copy.label, detail: copy.detail };
  });
}

function checkCopy(id: PassCheckId, profile: Resolved): { label: string; detail: string } {
  switch (id) {
    case 'confirm-official':
      return { label: 'Open the official page before the drive', detail: PASSES_HONESTY };
    case 'dwr-license-12':
      return {
        label: 'Utah DWR fishing license for every angler age 12 or older',
        detail: `${FISHING_OPTIONS} ${LICENSE_BOUNDARY}`,
      };
    case 'dwr-guidebook':
      return {
        label: 'Read Middle vs Lower Provo tackle rules in the Utah Fishing Guidebook',
        detail: FISHING_TACKLE,
      };
    case 'dwr-kids-under-12':
      return {
        label: 'Separate anglers age 12 and older from children under 12',
        detail: kidsLicenseSentence(true),
      };
    case 'sundance-ahead':
      return {
        label: 'Arrange Sundance lift tickets, rentals, and ski or ride school',
        detail: SUNDANCE_AHEAD,
      };
    case 'sundance-reciprocity':
      return { label: 'Confirm Ikon or Mountain Collective reciprocity', detail: SUNDANCE_RECIPROCITY };
    case 'alpine-pass':
      return { label: 'American Fork Canyon day-use pass or America the Beautiful', detail: ALPINE_TRAILHEADS };
    case 'alpine-closure':
      return {
        label: 'Confirm the upper SR-92 winter closure',
        detail:
          'The upper Alpine Loop closure is typically late fall through late spring. Confirm it on the UDOT seasonal-roads page. SR-92 remains open to Sundance year-round.',
      };
    case 'deer-creek-pass':
      return {
        label: 'Utah State Parks day-use pass for Deer Creek',
        detail: `${ATB_NOT_STATE_PARK} This guide does not quote a day-use fee.`,
      };
    case 'deer-creek-ais':
      return { label: 'AIS check for a Deer Creek launch', detail: aisLaunchSentence(profile.residency) };
    case 'cave-reservation':
      return {
        label: 'Timed Timpanogos Cave tour on Recreation.gov',
        detail:
          'A timed cave tour reservation is required in advance through Recreation.gov. Tours are published for May through October, late spring through fall. This guide does not hold a reservation.',
      };
    case 'cave-trail':
      return {
        label: 'Plan the strenuous paved uphill trail',
        detail: profile.kidsUnder12
          ? 'The trail to the cave entrance is a strenuous paved uphill walk. Children under 12 walk the same strenuous paved uphill trail.'
          : 'The trail to the cave entrance is a strenuous paved uphill walk.',
      };
    case 'state-park-pass':
      return {
        label: 'Utah State Parks day-use pass for Deer Creek and Jordanelle',
        detail: `${ATB_NOT_STATE_PARK} ${JORDANELLE_NO_MINUTE} This guide does not quote a day-use fee.`,
      };
    case 'state-park-ais':
      return {
        label: 'AIS check for Deer Creek and Jordanelle',
        detail: aisLaunchSentence(profile.residency),
      };
    case 'atb-federal':
      return {
        label: 'America the Beautiful pass for federal entrance',
        detail: `An America the Beautiful pass covers federal entrance on Arches, Canyonlands, Capitol Reef, Bryce Canyon, and Zion. ${ATB_NOT_STATE_PARK}`,
      };
    case 'timed-entry':
      return {
        label: 'Confirm seasonal timed entry on Recreation.gov',
        detail: `${TIMED_ENTRY_RULE} This guide does not hold a timed entry.`,
      };
    default: {
      const never: never = id;
      throw new Error(`Missing check ${never}.`);
    }
  }
}
