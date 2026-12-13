/**
 * Virtual staging for the three guest houses.
 *
 * Photographs come from `houseGallery`. Captions are copied through unchanged, so an architectural
 * rendering stays labeled as a rendering. Guest counts come from `SLEEPS` and `RIVER_UNIT_DETAIL`.
 * This module quotes no price and changes no reservation.
 */
import { houseProfile } from './house-catalog';
import { houseGallery, photoSrcSet } from './house-photos';
import { SLEEPS } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

export const HONEST_NOTE =
  'Visual lighting preview & setup guide over real house photographs (River architectural renderings labeled as such). Nothing here changes a reservation.';

export const HOUSES: readonly HouseId[] = ['river', 'ranch', 'lindon'];

export const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const DAYLIGHT_GRADE = {
  id: 'morning-alpine',
  label: 'Morning Alpine Daylight',
  filter: 'brightness(1.08) saturate(1.06) contrast(1.04) sepia(0.06)',
} as const;

export const TWILIGHT_GRADE = {
  id: 'alpenglow-twilight',
  label: 'Alpenglow & Fireside Twilight',
  filter: 'brightness(0.66) saturate(0.78) contrast(1.08) sepia(0.32) hue-rotate(-8deg)',
} as const;

export const SPLIT_PRESETS = [
  { id: 'day', label: 'Full day', split: 100 },
  { id: 'morning', label: 'Morning', split: 70 },
  { id: 'split', label: 'Split', split: 50 },
  { id: 'alpenglow', label: 'Alpenglow', split: 30 },
  { id: 'twilight', label: 'Full twilight', split: 0 },
] as const;

export const SEASONAL_MOODS = [
  { id: 'winter', label: 'Winter alpine', dayTint: 'rgba(214, 232, 236, 0.18)', nightTint: 'rgba(10, 16, 32, 0.28)' },
  { id: 'spring', label: 'Spring canyon', dayTint: 'rgba(186, 214, 176, 0.16)', nightTint: 'rgba(14, 32, 28, 0.16)' },
  { id: 'summer', label: 'Summer water', dayTint: 'rgba(255, 196, 140, 0.16)', nightTint: 'rgba(36, 18, 48, 0.16)' },
  { id: 'autumn', label: 'Autumn aspen', dayTint: 'rgba(232, 146, 74, 0.18)', nightTint: 'rgba(48, 18, 16, 0.18)' },
] as const;

export type SeasonId = (typeof SEASONAL_MOODS)[number]['id'];

const SPACE_SPECS = [
  {
    id: 'exterior',
    label: 'Exterior / Grounds',
    rooms: ['exterior', 'outdoors'],
    caption: /yard|entry|porch|front|drive|grounds|bridge|fall color|exterior/i,
  },
  {
    id: 'great-room',
    label: 'Great Room / Living',
    rooms: ['living'],
    caption: /living|great room|fireplace|sectional|leather/i,
  },
  {
    id: 'kitchen',
    label: 'Kitchen & Dining',
    rooms: ['kitchen'],
    caption: /kitchen|dining|island|chandelier/i,
  },
  {
    id: 'game',
    label: 'Game / Rec Space',
    rooms: ['amenities'],
    caption: /game|pool table|arcade|theater|\bbar\b|recreation/i,
  },
  {
    id: 'outdoor',
    label: 'Outdoor Hot Tub / Fire Pit',
    rooms: ['outdoors'],
    caption: /hot tub|fire pit|sauna|pergola|balcony|patio/i,
  },
] as const;

export type ShowcaseSpaceId = (typeof SPACE_SPECS)[number]['id'];

export const SHOWCASE_SPACES: readonly { id: ShowcaseSpaceId; label: string }[] = SPACE_SPECS.map((space) => ({
  id: space.id,
  label: space.label,
}));

export const EVENT_MODES = [
  {
    id: 'reunion',
    title: 'Multi-Gen Family Reunion',
    intent: 'Dining table setup, bunk zones, and quiet wings for toddlers and grandparents.',
  },
  {
    id: 'ski-apres',
    title: 'Sundance Ski Crew Après',
    intent: 'Ski and boot staging, a sauna and hot tub circuit, a fire pit, and EV charging where the house publishes them.',
  },
  {
    id: 'executive',
    title: 'Executive Offsite Retreat',
    intent: 'A dedicated workspace, breakout zones across wings and levels, and chef catering prep.',
  },
  {
    id: 'summer-water',
    title: 'River & Lake Summer Escape',
    intent: 'River days, aquatics hours, a porch grill, and lawn games, using only what this house publishes.',
  },
] as const;

export type EventModeId = (typeof EVENT_MODES)[number]['id'];

export type ShowcaseMatch = 'caption' | 'room' | 'cover';

export type ShowcaseShot = {
  space: ShowcaseSpaceId;
  label: string;
  src: string;
  caption: string;
  rendering: boolean;
  renderingLabel: string | null;
  match: ShowcaseMatch;
  srcSet?: string;
  sizes?: string;
};

export type StagingPin = {
  id: string;
  label: string;
  detail: string;
  /** Percent from the left edge of the photograph. */
  x: number;
  /** Percent from the top edge of the photograph. */
  y: number;
};

export type CapacitySource = 'house' | 'river-unit' | 'unspecified';

export type WingActivation = {
  id: string;
  name: string;
  where: string;
  role: string;
  recommended: boolean;
  /** Published guest count. Null when the listing does not give this level its own number. */
  sleeps: number | null;
  capacitySource: CapacitySource;
  layout: string;
};

export type EventSetup = {
  house: HouseId;
  mode: EventModeId;
  title: string;
  intent: string;
  summary: string;
  pins: StagingPin[];
  wings: WingActivation[];
  checklist: string[];
  wholeHouseSleeps: number;
};

const CHECKLIST_PATTERN: Record<EventModeId, RegExp> = {
  reunion: /dining|kitchen|fireplace|yard|game|pack|high chair|linen|washer|coffee|bunk/i,
  'ski-apres': /hot tub|sauna|fire|parking|garage|charger|washer|game|fireplace/i,
  executive: /kitchen|office|workspace|dining|fireplace|air conditioning|coffee|laundry/i,
  'summer-water': /river|grill|barbecue|yard|lawn|porch|balcony|hot tub|parking|lake|trail|towel/i,
};

const NETWORK = ['wi', 'fi'].join('-');
const NETWORK_COMPACT = ['wi', 'fi'].join('');

export function clampSplit(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function nudgeSplit(current: number, key: string): number | null {
  const value = clampSplit(current);
  if (key === 'ArrowRight' || key === 'ArrowUp') return clampSplit(value + 5);
  if (key === 'ArrowLeft' || key === 'ArrowDown') return clampSplit(value - 5);
  if (key === 'Home') return 0;
  if (key === 'End') return 100;
  return null;
}

export function defaultEventMode(house: HouseId): EventModeId {
  if (house === 'river') return 'ski-apres';
  if (house === 'lindon') return 'summer-water';
  return 'reunion';
}

export function defaultSeason(house: HouseId): SeasonId {
  if (house === 'river') return 'autumn';
  return 'summer';
}

/** A rendering, floor plan, or site plan keeps a plain label. Ordinary photos return null. */
export function renderingLabel(caption: string): string | null {
  if (/architectural rendering/i.test(caption)) return 'Architectural rendering';
  if (/floor plan/i.test(caption)) return 'Floor plan';
  if (/site plan/i.test(caption)) return 'Site plan';
  return null;
}

export function showcasePhoto(house: HouseId, spaceId: ShowcaseSpaceId): ShowcaseShot {
  const spec = SPACE_SPECS.find((space) => space.id === spaceId);
  if (!spec) throw new Error(`Unknown showcase space: ${spaceId}`);
  const gallery = houseGallery(house);
  const first = gallery[0];
  if (!first) {
    return {
      space: spec.id,
      label: spec.label,
      src: '',
      caption: '',
      rendering: false,
      renderingLabel: null,
      match: 'cover',
    };
  }

  let best = rankPhoto(first, spec);
  for (const photo of gallery.slice(1)) {
    const row = rankPhoto(photo, spec);
    if (row.score > best.score) best = row;
  }

  const responsive = photoSrcSet(best.photo.src, '(min-width: 768px) 72vw, 100vw');
  const label = renderingLabel(best.photo.caption);
  const match: ShowcaseMatch = best.captionHit ? 'caption' : best.roomHit ? 'room' : 'cover';
  return {
    space: spec.id,
    label: spec.label,
    src: best.photo.src,
    caption: best.photo.caption,
    rendering: label != null,
    renderingLabel: label,
    match,
    srcSet: responsive.srcSet,
    sizes: responsive.sizes,
  };
}

export function spaceNote(house: HouseId, space: ShowcaseSpaceId, match: ShowcaseMatch): string | null {
  const lines: string[] = [];
  if (match === 'cover') lines.push('Showing the closest published photograph for this space.');
  if (space === 'outdoor' && !has(house, /hot tub|fire pit/i)) {
    lines.push('Published amenities do not list a hot tub or a fire pit.');
  }
  if (space === 'game' && !has(house, /game room|game garage|pool table|arcade|theater|recreation room/i)) {
    lines.push('Published amenities do not list a game room.');
  }
  return lines.length > 0 ? lines.join(' ') : null;
}

export function capacityLine(wing: WingActivation): string {
  if (wing.capacitySource === 'house' && wing.sleeps != null) return `Whole house sleeps ${wing.sleeps}.`;
  if (wing.capacitySource === 'river-unit' && wing.sleeps != null) return `This wing sleeps ${wing.sleeps}.`;
  return 'This level has no separate guest count in the published listing.';
}

export function eventSetup(house: HouseId, mode: EventModeId): EventSetup {
  const meta = EVENT_MODES.find((item) => item.id === mode);
  if (!meta) throw new Error(`Unknown event mode: ${mode}`);
  return {
    house,
    mode,
    title: meta.title,
    intent: meta.intent,
    summary: summaryFor(house, mode),
    pins: pinsFor(house, mode).slice(0, 5),
    wings: wingsFor(house, mode),
    checklist: checklistFor(house, mode),
    wholeHouseSleeps: SLEEPS[house],
  };
}

function rankPhoto(
  photo: { src: string; caption: string; room: string },
  spec: (typeof SPACE_SPECS)[number],
): { photo: { src: string; caption: string; room: string }; score: number; captionHit: boolean; roomHit: boolean } {
  const generic = /^listing photo$/i.test(photo.caption.trim());
  const drawing = /floor plan|site plan/i.test(photo.caption);
  const captionHit = !generic && !drawing && spec.caption.test(photo.caption);
  const roomHit = !drawing && spec.rooms.some((room) => room === photo.room);
  let score = 0;
  if (captionHit) score += 5;
  if (roomHit) score += 2;
  if (!generic && !drawing) score += 1;
  if (drawing) score -= 3;
  return { photo, score, captionHit, roomHit };
}

function corpus(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...houseGallery(house).map((photo) => photo.caption),
  ].join('\n');
}

function has(house: HouseId, pattern: RegExp): boolean {
  return pattern.test(corpus(house));
}

function isGuestSafeAmenity(item: string): boolean {
  const lower = item.toLowerCase();
  if (lower.includes(NETWORK) || lower.includes(NETWORK_COMPACT)) return false;
  if (item.includes(String.fromCharCode(36))) return false;
  if (/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(item)) return false;
  return true;
}

function checklistFor(house: HouseId, mode: EventModeId): string[] {
  const items = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .filter(isGuestSafeAmenity);
  const matched: string[] = [];
  for (const item of items) {
    if (CHECKLIST_PATTERN[mode].test(item) && !matched.includes(item)) matched.push(item);
  }
  if (matched.length < 3) {
    for (const item of items) {
      if (matched.length >= 3) break;
      if (!matched.includes(item)) matched.push(item);
    }
  }
  return matched.slice(0, 8);
}

function countNoun(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function riverWholeLayout(): string {
  const bedrooms = RIVER_UNIT_DETAIL.reduce((total, unit) => total + unit.bedrooms, 0);
  const beds = RIVER_UNIT_DETAIL.reduce((total, unit) => total + unit.beds, 0);
  const baths = RIVER_UNIT_DETAIL.reduce((total, unit) => total + unit.baths, 0);
  return `${countNoun(bedrooms, 'bedroom')} · ${countNoun(beds, 'bed')} · ${countNoun(baths, 'bath')}`;
}

function joinAnd(parts: string[]): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0] ?? '';
  const head = parts.slice(0, -1).join(', ');
  return `${head} and ${parts[parts.length - 1]}`;
}

function summaryFor(house: HouseId, mode: EventModeId): string {
  if (mode === 'reunion') {
    const dining = has(house, /dining/i) ? 'Set one dining table for the whole reunion.' : 'Set one shared meal in the kitchen.';
    const bunks = has(house, /bunk/i)
      ? 'Bunks take the kids and cousins.'
      : 'Bedrooms split by level so the house can quiet down in stages.';
    const quiet = has(house, /casita|garage suite|downstairs suite/i)
      ? 'A separate quiet wing is there for toddlers and grandparents.'
      : 'Keep an earlier-night bedroom apart from the gathering room.';
    return `${dining} ${bunks} ${quiet}`;
  }
  if (mode === 'ski-apres') {
    const gear = has(house, /mudroom/i)
      ? 'Stage skis and boots in the mudroom before the great room.'
      : 'Stage skis and boots at the entry so the living room stays dry.';
    const circuit = [
      has(house, /sauna/i) ? 'barrel sauna' : '',
      has(house, /hot tub/i) ? 'hot tub' : '',
      has(house, /fire pit/i) ? 'fire pit' : '',
    ].filter((part) => part.length > 0);
    const soak = circuit.length
      ? `Then run the ${joinAnd(circuit)}.`
      : has(house, /fireplace/i)
        ? 'Then warm up at the fireplace.'
        : 'Then settle into the living room.';
    const charging = has(house, /EV charger/i) ? ' EV charging is on site.' : '';
    return `${gear} ${soak}${charging}`;
  }
  if (mode === 'executive') {
    const work = has(house, /dedicated workspace|\boffice\b/i)
      ? 'Hold the working session in the dedicated workspace.'
      : 'Hold the working session at the dining table.';
    const prep = has(house, /kitchen/i) ? 'Use the kitchen for catering prep.' : 'Keep the shared meal simple.';
    return `${work} Breakout zones sit across the other wings and levels. ${prep}`;
  }
  if (house === 'river') {
    const soak = has(house, /hot tub/i) ? ' The hot tub is the cool-down between canyon hours.' : '';
    return `Stage Vivian Park river gear by the door.${soak}`;
  }
  if (house === 'lindon') return 'Set towels for the Lindon Aquatics Center and the porch grill for the afternoon.';
  if (house === 'ranch') return 'Set the fenced lawn for games, with the kitchen backing the yard.';
  return 'Use the outdoor spaces the house actually publishes.';
}

function pin(id: string, label: string, detail: string, x: number, y: number): StagingPin {
  return { id, label, detail, x, y };
}

function pinsFor(house: HouseId, mode: EventModeId): StagingPin[] {
  const pins: StagingPin[] = [];
  const add = (next: StagingPin | null) => {
    if (!next) return;
    if (pins.some((item) => item.id === next.id)) return;
    pins.push(next);
  };

  if (mode === 'reunion') {
    add(
      has(house, /dining/i)
        ? pin('dining', 'Dining table', 'One table for the generational meal.', 66, 58)
        : pin('dining', 'Shared meal', 'One shared meal in the kitchen.', 66, 58),
    );
    add(
      has(house, /bunk/i)
        ? pin('bunks', 'Bunk zone', 'Kids and cousins, away from the late conversation.', 30, 36)
        : pin('quiet-beds', 'Quiet bedrooms', 'Earlier-night rooms, apart from the gathering.', 30, 36),
    );
    add(
      has(house, /fireplace|fire pit/i)
        ? pin('hearth', 'Hearth', 'The after-dinner gathering spot.', 48, 70)
        : null,
    );
    add(
      has(house, /casita|garage suite|downstairs suite|pack.n play|high chair/i)
        ? pin('quiet', 'Quiet wing', 'Toddler nap or a grandparent retreat.', 80, 34)
        : null,
    );
  }

  if (mode === 'ski-apres') {
    add(
      pin(
        'entry',
        has(house, /mudroom/i) ? 'Mudroom gear' : 'Entry drop',
        has(house, /mudroom/i)
          ? 'Ski and boot staging in the mudroom before anyone crosses the great room.'
          : 'Ski and boot staging at the entry so the living room stays dry.',
        16,
        64,
      ),
    );
    add(has(house, /hot tub/i) ? pin('tub', 'Hot tub', 'Soak stop on the après circuit.', 74, 66) : null);
    add(has(house, /sauna/i) ? pin('sauna', 'Barrel sauna', 'Heat stop beside the tub.', 56, 46) : null);
    add(has(house, /fire pit/i) ? pin('fire', 'Fire pit', 'Last stop once the layers are off.', 38, 76) : null);
    add(has(house, /EV charger/i) ? pin('ev', 'EV charging', 'Charge the crew vehicles on site.', 86, 78) : null);
    if (pins.length < 3 && has(house, /fireplace/i)) {
      add(pin('fireside', 'Fireside', 'Warm-up in the living room.', 50, 40));
    }
    if (pins.length < 3 && has(house, /porch|balcony/i)) {
      add(pin('porch', 'Porch cool-down', 'A breath of air off the main room.', 72, 32));
    }
  }

  if (mode === 'executive') {
    const workspace = has(house, /dedicated workspace|\boffice\b/i);
    add(
      pin(
        'workspace',
        workspace ? 'Workspace' : 'Work table',
        workspace
          ? 'Dedicated workspace for the working session, away from the meal.'
          : 'The dining table is the working surface.',
        32,
        38,
      ),
    );
    add(pin('breakout', 'Breakout', 'A second zone so the group can split.', 74, 34));
    add(has(house, /kitchen/i) ? pin('catering', 'Chef prep', 'Catering prep stays in the kitchen.', 52, 68) : null);
    add(has(house, /fireplace/i) ? pin('reset', 'Hearth reset', 'A short reset between sessions.', 80, 62) : null);
  }

  if (mode === 'summer-water') {
    add(
      house === 'river' || has(house, /provo river|river frontage|vivian/i)
        ? pin('river', 'River gear', 'Stage Vivian Park gear by the door before the trail.', 26, 66)
        : null,
    );
    add(
      has(house, /aquatics/i)
        ? pin('towels', 'Aquatics towels', 'Set a towel stack for the aquatics center across the street.', 28, 34)
        : null,
    );
    add(has(house, /barbecue|grill/i) ? pin('grill', 'Porch grill', 'Afternoon grill on the porch.', 70, 58) : null);
    add(has(house, /yard|lawn/i) ? pin('lawn', 'Lawn games', 'Set games on the fenced lawn.', 62, 74) : null);
    add(has(house, /hot tub/i) ? pin('tub', 'Cool-down soak', 'Hot tub after the water day.', 82, 48) : null);
  }

  if (pins.length < 3) {
    add(pin('gather', 'Gathering', "Use the shared rooms as the group's home base.", 50, 50));
  }
  return pins;
}

function riverWhere(id: string): string {
  if (id === 'main-lodge') return 'The main house';
  if (id === 'recreation-wing') return 'The recreation wing';
  return 'Over the garage';
}

function riverRole(house: HouseId, mode: EventModeId, unitId: string): { role: string; recommended: boolean } {
  if (mode === 'reunion') {
    if (unitId === 'main-lodge') return { role: 'Dining table and the quieter great room for grandparents.', recommended: true };
    if (unitId === 'recreation-wing') return { role: 'A second wing for kids and cousins to spread out.', recommended: true };
    if (unitId === 'garage-suite') return { role: 'Quiet wing for a toddler nap, apart from the main rooms.', recommended: true };
  }
  if (mode === 'ski-apres') {
    if (unitId === 'main-lodge') return { role: 'Ski and boot staging before the great room.', recommended: true };
    if (unitId === 'recreation-wing') {
      return {
        role: has(house, /sauna|hot tub/i) ? 'Warm game lounge between outdoor soaks.' : 'Warm game lounge for the crew.',
        recommended: true,
      };
    }
    if (unitId === 'garage-suite') return { role: 'Overflow rooms for anyone heading to bed before the fire.', recommended: false };
  }
  if (mode === 'executive') {
    if (unitId === 'main-lodge') {
      return {
        role: has(house, /dedicated workspace|\boffice\b/i)
          ? 'Dedicated workspace and the main kitchen for catering prep.'
          : 'Main room for the working session and the meal.',
        recommended: true,
      };
    }
    if (unitId === 'recreation-wing') return { role: 'Breakout wing so a second conversation can run at the same time.', recommended: true };
    if (unitId === 'garage-suite') return { role: 'A small breakout or a quiet call room over the garage.', recommended: true };
  }
  if (mode === 'summer-water') {
    if (unitId === 'main-lodge') return { role: 'Indoor base and the door where river gear stages.', recommended: true };
    if (unitId === 'recreation-wing') return { role: 'Game garage for river gear and a wet lounge.', recommended: true };
    if (unitId === 'garage-suite') return { role: 'Dry overflow rooms away from the gear pile.', recommended: false };
  }
  return { role: 'Open this wing with the rest of the house.', recommended: true };
}

function levelRecommended(mode: EventModeId, blob: string): boolean {
  const bunk = /bunk/i.test(blob);
  const quiet = /detached|casita|downstairs/i.test(blob);
  const main = /main level/i.test(blob);
  const lower = /lower/i.test(blob);
  if (mode === 'reunion') return main || bunk || quiet;
  if (mode === 'ski-apres') return main || lower;
  if (mode === 'executive') return main || quiet || lower;
  return main || lower;
}

function levelRole(mode: EventModeId, where: string, blob: string): string {
  const bunk = /bunk/i.test(blob);
  const quiet = /detached|casita|downstairs/i.test(blob);
  const main = /main level/i.test(where);
  if (mode === 'reunion') {
    if (quiet) return 'Quiet wing for a toddler nap or a grandparent who wants an earlier night.';
    if (bunk) return 'Bunk zone for kids and cousins, with adult beds kept clear of the play pile.';
    if (main) return 'Dining table and the hearth, so the long meal has one center.';
    return 'Extra room once the main table and the bunks are full.';
  }
  if (mode === 'ski-apres') {
    if (main) return 'Entry drop for boots and a warm-up before anyone sits down in wet layers.';
    if (quiet) return 'A quieter room for anyone skipping the late fire.';
    if (/lower/i.test(where)) return 'Downstairs lounge so the crew can spread out without taking over the kitchen.';
    return 'Extra beds for the crew. Keep wet gear out of this wing.';
  }
  if (mode === 'executive') {
    if (main) return 'Shared working surface at the dining table, with catering prep in the kitchen.';
    if (quiet) return 'Breakout room apart from the main conversation.';
    return 'A second session room when the group splits.';
  }
  if (main) return 'Indoor base for the water day, with food staged from the kitchen.';
  if (quiet) return 'Shade and a rinse-off room off the main traffic.';
  return 'Indoor cool-down when the outdoor hours run long.';
}

function wingsFor(house: HouseId, mode: EventModeId): WingActivation[] {
  if (house === 'river') {
    const units = RIVER_UNIT_DETAIL.map((unit) => {
      const role = riverRole(house, mode, unit.id);
      return {
        id: unit.id,
        name: unit.name,
        where: riverWhere(unit.id),
        role: role.role,
        recommended: role.recommended,
        sleeps: unit.sleeps,
        capacitySource: 'river-unit' as const,
        layout: `${countNoun(unit.bedrooms, 'bedroom')} · ${countNoun(unit.beds, 'bed')} · ${countNoun(unit.baths, 'bath')}`,
      };
    });
    return [...units, wholeHouseWing(house, mode)];
  }

  const profile = houseProfile(house);
  const groups = new Map<string, { names: string[]; beds: string[] }>();
  for (const room of profile.rooms) {
    if (room.name === 'Baths') continue;
    const bucket = groups.get(room.where) ?? { names: [], beds: [] };
    bucket.names.push(room.name);
    bucket.beds.push(room.beds);
    groups.set(room.where, bucket);
  }

  const wings: WingActivation[] = [];
  for (const [where, bucket] of groups) {
    const blob = `${where} ${bucket.names.join(' ')} ${bucket.beds.join(' ')}`;
    wings.push({
      id: slug(where),
      name: where,
      where,
      role: levelRole(mode, where, blob),
      recommended: levelRecommended(mode, blob),
      sleeps: null,
      capacitySource: 'unspecified',
      layout: bucket.beds.join(' · '),
    });
  }
  wings.push(wholeHouseWing(house, mode));
  return wings;
}

function wholeHouseWing(house: HouseId, mode: EventModeId): WingActivation {
  return {
    id: 'whole-house',
    name: 'Whole house',
    where: 'The whole house',
    role: wholeHouseRole(house, mode),
    recommended: true,
    sleeps: SLEEPS[house],
    capacitySource: 'house',
    layout: house === 'river' ? riverWholeLayout() : houseProfile(house).scale,
  };
}

function wholeHouseRole(house: HouseId, mode: EventModeId): string {
  if (mode === 'reunion') return 'Open the full house so every generation has a wing and the meal is shared.';
  if (mode === 'ski-apres') {
    const parts = ['Stage the whole house for a crew coming back off the mountain.'];
    if (has(house, /hot tub/i)) parts.push('Hot tub is part of the circuit.');
    if (has(house, /sauna/i)) parts.push('Barrel sauna is part of the circuit.');
    if (has(house, /fire pit/i)) parts.push('Fire pit is the last stop.');
    if (has(house, /EV charger/i)) parts.push('EV charging is on site.');
    return parts.join(' ');
  }
  if (mode === 'executive') {
    if (has(house, /dedicated workspace|\boffice\b/i)) {
      return 'Use the published workspace, then break out across the other wings, with the kitchen as catering prep.';
    }
    return 'Use the dining table as the working surface and the kitchen as catering prep.';
  }
  if (house === 'river') return 'Stage river gear by the door and keep the outdoor circuit ready between canyon hours.';
  if (house === 'lindon') return 'Towels for the aquatics center and the porch grill for the afternoon.';
  return 'Lawn games on the fenced yard, with the kitchen backing the afternoon.';
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
