/**
 * Twelve-month preventive maintenance for River, Ranch, and Lindon.
 *
 * A task is kept only when every cited phrase is in the published catalog, stay guide,
 * or River unit table. Snowfall can dispatch a plow and de-ice. Canyon road status is
 * outside this module.
 */

import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

export type MaintenanceHouseId = HouseId;

export const MAINTENANCE_HOUSES = ['river', 'ranch', 'lindon'] as const;

export const MAINTENANCE_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type MaintenanceSeason = (typeof MAINTENANCE_SEASONS)[number];

/** River scopes. `main` / `rec` / `garage` are the three bookable wings. `whole` is the shared site. */
export const RIVER_WING_SCOPES = ['whole', 'main', 'rec', 'garage'] as const;
export type RiverWingScope = (typeof RIVER_WING_SCOPES)[number];

export const SEASON_MONTHS: Record<MaintenanceSeason, readonly number[]> = {
  winter: [12, 1, 2],
  spring: [3, 4, 5],
  summer: [6, 7, 8],
  fall: [9, 10, 11],
};

export const PLOW_SNOW_THRESHOLD_IN = 2;

export const COMPLETION_STORAGE_KEY = 'uml-seasonal-maintenance-v1';

export const HOUSE_LABEL: Record<MaintenanceHouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const WING_LABEL: Record<RiverWingScope, string> = {
  whole: 'Whole house',
  main: 'Main lodge',
  rec: 'Recreation wing',
  garage: 'Garage suite',
};

export const SEASON_LABEL: Record<MaintenanceSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export type MaintenanceTemplate = {
  id: string;
  house: MaintenanceHouseId;
  wing: RiverWingScope | null;
  title: string;
  detail: string;
  /** The published phrase this task cites. */
  grounds: string;
  months: readonly number[];
  steps: readonly string[];
};

export type ScheduledTask = {
  id: string;
  templateId: string;
  house: MaintenanceHouseId;
  wing: RiverWingScope | null;
  season: MaintenanceSeason;
  year: number;
  month: number;
  /** First day of the due month, `YYYY-MM-DD`. The task stays due through that month. */
  dueOn: string;
  title: string;
  detail: string;
  grounds: string;
  steps: readonly string[];
};

export type TaskTiming = 'completed' | 'overdue' | 'due' | 'upcoming';

export type CompletionLog = Record<string, string>;

export type MaintenanceFilter = {
  house?: MaintenanceHouseId | 'all';
  wing?: RiverWingScope | 'all';
  season?: MaintenanceSeason | 'all';
  hideLindon?: boolean;
};

export type Snow48Reading = {
  /** Preferred field when a caller already normalized the 48-hour total. */
  snow48In?: number | null;
  /** Field name used by the public conditions payload. */
  snow48?: number | null;
};

export type Snow48Input = number | null | undefined | Snow48Reading;

export type PlowChecklistItem = {
  id: string;
  house: MaintenanceHouseId;
  label: string;
  grounds: string;
};

export type PlowDispatch = {
  thresholdIn: number;
  snow48In: number | null;
  ready: boolean;
  checklistMode: 'dispatch' | 'standby';
  reason: string;
  /** Always false. A snowfall total is not a canyon-road report. */
  includesCanyonRoadStatus: false;
  checklist: readonly PlowChecklistItem[];
};

type Needle = string | RegExp;

type TaskCandidate = {
  id: string;
  house: MaintenanceHouseId;
  wing: RiverWingScope | null;
  title: string;
  detail: string;
  requires: readonly Needle[];
  months: readonly number[];
  steps: readonly string[];
  largeGroup?: boolean;
};

type PlowCandidate = {
  id: string;
  house: MaintenanceHouseId;
  label: string;
  requires: readonly Needle[];
};

const ISO_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

const HOUSE_ORDER: Record<MaintenanceHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const WING_ORDER: Record<RiverWingScope, number> = { whole: 0, main: 1, rec: 2, garage: 3 };

const TASKS: readonly TaskCandidate[] = [
  {
    id: 'river-walkway-ice',
    house: 'river',
    wing: 'whole',
    title: 'Canyon snow and ice walkway check',
    detail: 'Check snow and ice on the steps, driveway edges, and the walk to parking. Keep the canyon lane clear for plows.',
    requires: ['Keep the canyon road clear for plows in winter.', 'AWD or 4WD in winter.'],
    months: [11, 12, 1, 2, 3],
    steps: [
      'Walk the steps, driveway edges, and the path to parking.',
      'De-ice those walks when snow is down.',
      'Keep the canyon lane clear so plows can pass.',
    ],
  },
  {
    id: 'river-sauna-inspection',
    house: 'river',
    wing: 'whole',
    title: 'Barrel sauna inspection',
    detail: 'Inspect the outdoor barrel sauna before winter use, again in midwinter, and at spring startup.',
    requires: ['Barrel sauna'],
    months: [1, 4, 10],
    steps: [
      'Inspect the barrel shell, door seal, and benches.',
      'Confirm the heater area is clear.',
      'Walk the path from the house to the sauna.',
    ],
  },
  {
    id: 'river-bank-runoff',
    house: 'river',
    wing: 'whole',
    title: 'Provo River bank and spring runoff check',
    detail: 'Walk the river frontage in spring. The water runs cold and fast, especially in runoff.',
    requires: ['Provo River frontage', 'The Provo River runs cold and fast, especially in spring.'],
    months: [3, 4, 5],
    steps: [
      'Walk the river frontage and look for bank erosion.',
      'Treat spring water as cold and fast.',
      'Keep children off the bank until the path is confirmed.',
    ],
  },
  {
    id: 'river-ev-chargers',
    house: 'river',
    wing: 'whole',
    title: 'EV charger inspection',
    detail: 'Inspect the three outdoor EV chargers at the parking area before summer groups and again before winter.',
    requires: ['Three EV chargers'],
    months: [4, 10],
    steps: [
      'Inspect housings, cords, and pedestals.',
      'Clear snow and debris away from the pedestals.',
      'Confirm all three chargers are still in the parking area.',
    ],
  },
  {
    id: 'river-hot-tub',
    house: 'river',
    wing: 'whole',
    title: 'Hot tub water check',
    detail: 'Check the outdoor hot tub where the river runs past.',
    requires: ['Hot tub', 'with the river running past.'],
    months: [1, 7],
    steps: [
      'Check water clarity.',
      'Confirm the surround is clear of debris.',
      'Leave the path to the tub walkable.',
    ],
  },
  {
    id: 'river-septic-water',
    house: 'river',
    wing: 'whole',
    title: 'Septic and water-use check',
    detail: 'The house is on septic. Before peak group months, confirm the toilet-paper rule and that wipes are not stocked.',
    requires: ['The house is on septic.', 'Only toilet paper goes in the toilets.'],
    months: [4, 9],
    steps: [
      'Confirm only toilet paper is stocked for the toilets.',
      'Keep wipes out of the baths.',
      'Check that a large-group turnover did not leave wipes behind.',
    ],
  },
  {
    id: 'river-fire-pit',
    house: 'river',
    wing: 'whole',
    title: 'Fire pit seasonal check',
    detail: 'Check the outdoor fire pit at the start of the warm season and again in early fall.',
    requires: ['Fire pit'],
    months: [5, 9],
    steps: [
      'Clear debris out of the fire pit.',
      'Confirm the seating around it is stable.',
    ],
  },
  {
    id: 'river-main-fireplace',
    house: 'river',
    wing: 'main',
    title: 'Great room fireplace inspection',
    detail: 'Inspect the great room fireplace in the main house before heating season and again midwinter.',
    requires: ['Great room with a fireplace', 'The main house'],
    months: [1, 9],
    steps: [
      'Inspect the fireplace in the great room.',
      'Confirm the surround is clear before a group arrives.',
    ],
  },
  {
    id: 'river-main-kitchen',
    house: 'river',
    wing: 'main',
    title: 'Main kitchen inspection',
    detail: 'Check the main kitchen and its long island before summer groups and again before the holidays.',
    requires: ['A main kitchen with a long island'],
    months: [6, 12],
    steps: [
      'Check the long island and the appliances around it.',
      'Run the dishwasher empty if it has been sitting.',
    ],
  },
  {
    id: 'river-rec-kitchen',
    house: 'river',
    wing: 'rec',
    title: 'Recreation wing kitchen inspection',
    detail: 'Check the second kitchen in the recreation wing before the busy season and again late in the year.',
    requires: ['The recreation wing', 'second in the recreation wing'],
    months: [5, 11],
    steps: [
      'Check the second kitchen in the recreation wing.',
      'Confirm it can cover a second family cooking at once.',
    ],
  },
  {
    id: 'river-rec-room',
    house: 'river',
    wing: 'rec',
    title: 'Recreation room and den check',
    detail: 'Walk the recreation room and den on the recreation wing.',
    requires: ['Recreation room and den'],
    months: [6, 12],
    steps: [
      'Walk the recreation room and the den.',
      'Confirm seating and surfaces are ready for a group.',
    ],
  },
  {
    id: 'river-game-garage',
    house: 'river',
    wing: 'garage',
    title: 'Heated game garage inspection',
    detail: 'Check heat and the games and river gear in the heated game garage before winter and again in spring.',
    requires: ['Heated game garage', 'games and river gear'],
    months: [4, 10],
    steps: [
      'Confirm the heated game garage is holding heat.',
      'Check the games and river gear stored there.',
    ],
  },
  {
    id: 'river-garage-entry',
    house: 'river',
    wing: 'garage',
    title: 'Garage suite entry check',
    detail: 'Check the entry, heat, and walk up to the suite over the garage.',
    requires: ['Over the garage', 'River Garage Suite'],
    months: [3, 11],
    steps: [
      'Walk the entry to the suite over the garage.',
      'Confirm the suite is warm enough for the season.',
    ],
  },
  {
    id: 'river-hvac',
    house: 'river',
    wing: 'whole',
    title: 'Large-group HVAC check',
    detail: 'Service the published air conditioning before a full house, in midsummer, and again in fall.',
    requires: ['Air conditioning'],
    months: [4, 7, 10],
    steps: [
      'Check that air conditioning cools before a full house.',
      'Clean a dirty filter.',
      'Repeat the check in midsummer and fall.',
    ],
    largeGroup: true,
  },
  {
    id: 'river-laundry',
    house: 'river',
    wing: 'main',
    title: 'Laundry and office check',
    detail: 'Check the office and laundry in the main house before late summer turnovers.',
    requires: ['Office and laundry'],
    months: [8],
    steps: [
      'Run a short washer cycle if the machines have been idle.',
      'Confirm the office workspace is clear.',
    ],
  },
  {
    id: 'ranch-game-room',
    house: 'ranch',
    wing: null,
    title: 'Game room check',
    detail: 'Check the pool table, the stand-up arcade, the theater seating, and the bar downstairs.',
    requires: ['A game room for the group', 'Pool table', 'Stand-up arcade', 'Theater seating and a bar'],
    months: [3, 6, 9, 12],
    steps: [
      'Check the pool table and the stand-up arcade.',
      'Check the theater seating and the bar.',
    ],
  },
  {
    id: 'ranch-hot-tub-drain',
    house: 'ranch',
    wing: null,
    title: 'Hot tub drain and refill',
    detail: 'Drain and refill the hot tub under the pergola, then put the cover back on. The tub stays available year round.',
    requires: ['Hot tub under a pergola', 'Put the hot tub cover back on.', 'year round', 'No glass in or near the tub.'],
    months: [4, 10],
    steps: [
      'Drain and refill the hot tub under the pergola.',
      'Put the hot tub cover back on after service.',
      'No glass in or near the tub.',
    ],
  },
  {
    id: 'ranch-hot-tub-cover',
    house: 'ranch',
    wing: null,
    title: 'Hot tub cover check',
    detail: 'Through winter, confirm the cover is back on the hot tub under the pergola.',
    requires: ['Put the hot tub cover back on.', 'Hot tub under a pergola'],
    months: [12, 1, 2],
    steps: [
      'Confirm the cover is on.',
      'Clear snow off the cover so it can close.',
    ],
  },
  {
    id: 'ranch-hvac',
    house: 'ranch',
    wing: null,
    title: 'Large-group HVAC check',
    detail: 'Service the published air conditioning before reunion-sized stays, in midsummer, and again in fall.',
    requires: ['Air conditioning'],
    months: [4, 7, 10],
    steps: [
      'Check that air conditioning cools before a full house.',
      'Clean a dirty filter.',
      'Repeat the check in midsummer and fall.',
    ],
    largeGroup: true,
  },
  {
    id: 'ranch-water',
    house: 'ranch',
    wing: null,
    title: 'Large-group water check',
    detail: 'Check the four full baths, the kitchen, and the casita kitchenette ahead of a full house.',
    requires: ['4 full baths', 'Full kitchen with a wide island', 'kitchenette'],
    months: [5, 9],
    steps: [
      'Run the baths and the kitchen sinks.',
      'Check the casita kitchenette.',
      'Look under sinks for slow drains.',
    ],
  },
  {
    id: 'ranch-family-gear',
    house: 'ranch',
    wing: null,
    title: 'Family gear check',
    detail: 'Clean and store the family gear this house publishes, including the high chair.',
    requires: [/Pack\s+\S+n play/, 'High chair'],
    months: [5, 11],
    steps: [
      'Inspect the high chair.',
      'Inspect the other family item cited for this task.',
      'Clean both and store them for the next family.',
    ],
  },
  {
    id: 'ranch-yard-spring',
    house: 'ranch',
    wing: null,
    title: 'Yard and garden spring startup',
    detail: 'Set up the fenced yard, lawn, and garden beds for the season, including patio furniture.',
    requires: ['Fenced yard and lawn', 'Garden beds', 'Patio furniture'],
    months: [4],
    steps: [
      'Walk the fenced yard and lawn.',
      'Set out patio furniture.',
      'Check the garden beds.',
    ],
  },
  {
    id: 'ranch-yard-fall',
    house: 'ranch',
    wing: null,
    title: 'Yard and garden fall cutback',
    detail: 'Cut back the garden beds and secure patio furniture before winter.',
    requires: ['Garden beds', 'Patio furniture', 'Fenced yard and lawn'],
    months: [10],
    steps: [
      'Cut back the garden beds.',
      'Secure patio furniture.',
      'Walk the fenced yard for anything that should come inside.',
    ],
  },
  {
    id: 'ranch-fire-pit',
    house: 'ranch',
    wing: null,
    title: 'Gas fire pit check',
    detail: 'Check the gas fire pit and its seating before summer and again in early fall.',
    requires: ['Gas fire pit with seating'],
    months: [6, 9],
    steps: [
      'Confirm the gas fire pit lights and shuts off.',
      'Check the seating around it.',
    ],
  },
  {
    id: 'ranch-fireplace',
    house: 'ranch',
    wing: null,
    title: 'Brick fireplace inspection',
    detail: 'Inspect the brick fireplace in the living room before heating season.',
    requires: ['brick fireplace'],
    months: [9],
    steps: [
      'Inspect the brick fireplace.',
      'Confirm the hearth is clear.',
    ],
  },
  {
    id: 'ranch-casita',
    house: 'ranch',
    wing: null,
    title: 'Casita check',
    detail: 'Check the detached casita, its bath, and its kitchenette.',
    requires: ['Casita', 'off the garage', 'kitchenette'],
    months: [8],
    steps: [
      'Walk the casita off the garage.',
      'Check its bath and kitchenette.',
    ],
  },
  {
    id: 'lindon-drive-ice',
    house: 'lindon',
    wing: null,
    title: 'Driveway and walk ice check',
    detail: 'De-ice the off-street driveway and the walk to the covered front porch.',
    requires: ['Off-street parking', 'Covered front porch'],
    months: [1, 2, 12],
    steps: [
      'De-ice the driveway.',
      'De-ice the walk to the covered front porch.',
    ],
  },
  {
    id: 'lindon-balcony-porch',
    house: 'lindon',
    wing: null,
    title: 'Balcony and porch check',
    detail: 'Check the private balcony with bistro seating and the covered front porch.',
    requires: ['Private balcony with bistro seating', 'Covered front porch'],
    months: [3, 11],
    steps: [
      'Check the balcony bistro seating.',
      'Walk the covered front porch.',
    ],
  },
  {
    id: 'lindon-yard-spring',
    house: 'lindon',
    wing: null,
    title: 'Fenced yard spring startup',
    detail: 'Turn exterior water back on for the fenced yard, uncover the barbecue grill, and set the balcony bistro seating.',
    requires: ['Fenced yard', 'Barbecue grill', 'Private balcony with bistro seating'],
    months: [4],
    steps: [
      'Turn exterior water back on for the fenced yard.',
      'Uncover the barbecue grill.',
      'Set the balcony bistro seating.',
    ],
  },
  {
    id: 'lindon-yard-winter',
    house: 'lindon',
    wing: null,
    title: 'Fenced yard winterization',
    detail: 'Shut off exterior water that serves the fenced yard, cover the barbecue grill, and store the balcony bistro seating.',
    requires: ['Fenced yard', 'Barbecue grill', 'Private balcony with bistro seating'],
    months: [10],
    steps: [
      'Shut off exterior water that serves the fenced yard.',
      'Cover the barbecue grill.',
      'Store the balcony bistro seating.',
    ],
  },
  {
    id: 'lindon-hvac',
    house: 'lindon',
    wing: null,
    title: 'Air conditioning seasonal check',
    detail: 'Check the published air conditioning in spring, midsummer, and fall.',
    requires: ['Air conditioning'],
    months: [4, 7, 10],
    steps: [
      'Confirm the air conditioning cools.',
      'Clean a dirty filter.',
    ],
  },
  {
    id: 'lindon-grill',
    house: 'lindon',
    wing: null,
    title: 'Barbecue grill check',
    detail: 'Check the barbecue grill before the warm season.',
    requires: ['Barbecue grill'],
    months: [5],
    steps: [
      'Uncover the barbecue grill.',
      'Confirm it lights and shuts off.',
    ],
  },
  {
    id: 'lindon-washer',
    house: 'lindon',
    wing: null,
    title: 'Washer and dryer check',
    detail: 'Check the washer and dryer before summer turnovers and again at year end.',
    requires: ['Washer and dryer'],
    months: [6, 12],
    steps: [
      'Run a short washer cycle if the machines have been idle.',
      'Confirm the dryer heats and the lint path is clear.',
    ],
  },
  {
    id: 'lindon-kitchen',
    house: 'lindon',
    wing: null,
    title: 'Full kitchen check',
    detail: 'Check the full kitchen before late summer.',
    requires: ['Full kitchen'],
    months: [8],
    steps: [
      'Check the sink, cold storage, and cooking surfaces.',
      'Run the dishwasher empty if it has been sitting.',
    ],
  },
  {
    id: 'lindon-fireplace',
    house: 'lindon',
    wing: null,
    title: 'Stone fireplace inspection',
    detail: 'Inspect the stone fireplace before heating season.',
    requires: ['Stone fireplace'],
    months: [9],
    steps: [
      'Inspect the stone fireplace.',
      'Confirm the hearth is clear.',
    ],
  },
];

const PLOW_TASKS: readonly PlowCandidate[] = [
  {
    id: 'river-drive',
    house: 'river',
    label: 'Plow the River House driveway and garage apron, and keep the canyon lane clear for plows.',
    requires: ['Keep the canyon road clear for plows in winter.', 'driveway and garage'],
  },
  {
    id: 'river-walks',
    house: 'river',
    label: 'De-ice steps and the walks to the hot tub, barrel sauna, and parking.',
    requires: ['Barrel sauna', 'Hot tub'],
  },
  {
    id: 'river-ev',
    house: 'river',
    label: 'Clear snow off the three EV charger pedestals.',
    requires: ['Three EV chargers'],
  },
  {
    id: 'river-garage',
    house: 'river',
    label: 'Clear the entry to the heated game garage and the suite over the garage.',
    requires: ['Heated game garage', 'Over the garage'],
  },
  {
    id: 'ranch-drive',
    house: 'ranch',
    label: 'Plow the Ranch House driveway. Do not block neighbors.',
    requires: ['Please do not block neighbors.'],
  },
  {
    id: 'ranch-tub',
    house: 'ranch',
    label: 'De-ice the walk to the hot tub under the pergola.',
    requires: ['Hot tub under a pergola'],
  },
  {
    id: 'ranch-casita',
    house: 'ranch',
    label: 'De-ice the path to the casita off the garage.',
    requires: ['off the garage', 'Casita'],
  },
  {
    id: 'lindon-drive',
    house: 'lindon',
    label: 'Plow the Lindon House driveway and de-ice the walk to the covered front porch.',
    requires: ['Off-street parking', 'Covered front porch'],
  },
];

/** Month 1–12 to a season. Anything else is not a maintenance month. */
export function seasonForMonth(month: number): MaintenanceSeason | null {
  if (month === 12 || month === 1 || month === 2) return 'winter';
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'fall';
  return null;
}

/**
 * Guest-facing copy for one house, plus the River unit names.
 * Nearby listings are left out so a shared canyon note cannot attach a River task to the valley houses.
 */
export function publishedHouseText(house: MaintenanceHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  const lines: string[] = [
    profile.tagline,
    profile.scale,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    profile.setting,
    stay.arrival,
    stay.parking,
    stay.bedrooms ?? '',
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
  ];
  if (house === 'river') {
    for (const unit of RIVER_UNIT_DETAIL) lines.push(unit.id, unit.name);
  }
  return lines.join('\n');
}

export function maintenanceHouses(options?: { hideLindon?: boolean }): MaintenanceHouseId[] {
  if (options?.hideLindon) return ['river', 'ranch'];
  return [...MAINTENANCE_HOUSES];
}

/** True when this house sleeps more than the Lindon house. Both figures come from the stay guide. */
function publishesLargeGroupStay(house: MaintenanceHouseId): boolean {
  return houseStay(house).sleeps > houseStay('lindon').sleeps;
}

function cite(text: string, needle: Needle): string | null {
  if (typeof needle === 'string') return text.includes(needle) ? needle : null;
  const match = text.match(needle);
  return match?.[0] ?? null;
}

function houseTexts(): Record<MaintenanceHouseId, string> {
  return {
    river: publishedHouseText('river'),
    ranch: publishedHouseText('ranch'),
    lindon: publishedHouseText('lindon'),
  };
}

function realizeTask(candidate: TaskCandidate, text: string): MaintenanceTemplate | null {
  if (candidate.largeGroup && !publishesLargeGroupStay(candidate.house)) return null;
  if (candidate.house === 'river' && candidate.wing === null) return null;
  const cites: string[] = [];
  for (const needle of candidate.requires) {
    const found = cite(text, needle);
    if (!found) return null;
    cites.push(found);
  }
  const months = candidate.months.filter((month) => seasonForMonth(month) !== null);
  if (months.length === 0 || cites.length === 0) return null;
  return {
    id: candidate.id,
    house: candidate.house,
    wing: candidate.house === 'river' ? candidate.wing : null,
    title: candidate.title,
    detail: candidate.detail,
    grounds: cites[0]!,
    months,
    steps: [...candidate.steps],
  };
}

/** Kept ids, and ids dropped because a cited phrase is not published. */
export function maintenanceCatalogAudit(): { kept: string[]; dropped: string[] } {
  const texts = houseTexts();
  const kept: string[] = [];
  const dropped: string[] = [];
  for (const candidate of TASKS) {
    if (realizeTask(candidate, texts[candidate.house])) kept.push(candidate.id);
    else dropped.push(candidate.id);
  }
  return { kept, dropped };
}

export function maintenanceTemplates(options?: { hideLindon?: boolean }): MaintenanceTemplate[] {
  const texts = houseTexts();
  const hidden = new Set(options?.hideLindon ? ['lindon'] : []);
  const templates: MaintenanceTemplate[] = [];
  for (const candidate of TASKS) {
    if (hidden.has(candidate.house)) continue;
    const template = realizeTask(candidate, texts[candidate.house]);
    if (template) templates.push(template);
  }
  return templates;
}

export function coveredMonths(house: MaintenanceHouseId, options?: { hideLindon?: boolean }): number[] {
  const months = new Set<number>();
  for (const template of maintenanceTemplates(options)) {
    if (template.house !== house) continue;
    for (const month of template.months) months.add(month);
  }
  return [...months].sort((left, right) => left - right);
}

function padMonth(month: number): string {
  return String(month).padStart(2, '0');
}

export function taskInstanceId(templateId: string, year: number, month: number): string {
  return `${templateId}:${year}-${padMonth(month)}`;
}

export function buildMaintenanceYear(year: number, options?: { hideLindon?: boolean }): ScheduledTask[] {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return [];
  const tasks: ScheduledTask[] = [];
  for (const template of maintenanceTemplates(options)) {
    for (const month of template.months) {
      const season = seasonForMonth(month);
      if (!season) continue;
      tasks.push({
        id: taskInstanceId(template.id, year, month),
        templateId: template.id,
        house: template.house,
        wing: template.wing,
        season,
        year,
        month,
        dueOn: `${year}-${padMonth(month)}-01`,
        title: template.title,
        detail: template.detail,
        grounds: template.grounds,
        steps: template.steps,
      });
    }
  }
  tasks.sort((left, right) => {
    if (left.dueOn !== right.dueOn) return left.dueOn < right.dueOn ? -1 : 1;
    if (left.house !== right.house) return HOUSE_ORDER[left.house] - HOUSE_ORDER[right.house];
    const leftWing = left.wing ? WING_ORDER[left.wing] : 0;
    const rightWing = right.wing ? WING_ORDER[right.wing] : 0;
    if (leftWing !== rightWing) return leftWing - rightWing;
    return left.title < right.title ? -1 : left.title > right.title ? 1 : 0;
  });
  return tasks;
}

export function filterTasks(tasks: readonly ScheduledTask[], filter: MaintenanceFilter = {}): ScheduledTask[] {
  return tasks.filter((task) => {
    if (filter.hideLindon && task.house === 'lindon') return false;
    if (filter.house && filter.house !== 'all' && task.house !== filter.house) return false;
    if (filter.wing && filter.wing !== 'all' && task.wing !== filter.wing) return false;
    if (filter.season && filter.season !== 'all' && task.season !== filter.season) return false;
    return true;
  });
}

export function taskTiming(dueOn: string, asOf: string, completedAt?: string | null): TaskTiming {
  if (completedAt) return 'completed';
  const dueMonth = dueOn.slice(0, 7);
  const nowMonth = asOf.slice(0, 7);
  if (dueMonth < nowMonth) return 'overdue';
  if (dueMonth === nowMonth) return 'due';
  return 'upcoming';
}

export function listOverdue(tasks: readonly ScheduledTask[], asOf: string, log: CompletionLog = {}): ScheduledTask[] {
  return tasks.filter((task) => taskTiming(task.dueOn, asOf, log[task.id]) === 'overdue');
}

export function listUpcoming(tasks: readonly ScheduledTask[], asOf: string, log: CompletionLog = {}): ScheduledTask[] {
  return tasks.filter((task) => {
    const timing = taskTiming(task.dueOn, asOf, log[task.id]);
    return timing === 'due' || timing === 'upcoming';
  });
}

export function readSnow48In(input: Snow48Input): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  if (input == null || typeof input !== 'object') return null;
  if ('snow48In' in input && input.snow48In !== undefined) {
    if (typeof input.snow48In === 'number' && Number.isFinite(input.snow48In)) return input.snow48In;
    if (input.snow48In !== null) return null;
  }
  if ('snow48' in input && typeof input.snow48 === 'number' && Number.isFinite(input.snow48)) return input.snow48;
  return null;
}

/** Pull a 48-hour snowfall total off a public-conditions payload. Invalid shapes stay unread. */
export function snow48FromConditions(body: unknown): number | null {
  if (!body || typeof body !== 'object') return null;
  const sundance = (body as { sundance?: unknown }).sundance;
  if (!sundance || typeof sundance !== 'object') return null;
  const block = sundance as Record<string, unknown>;
  const reading: Snow48Reading = {};
  if ('snow48In' in block) {
    const value = block.snow48In;
    reading.snow48In = typeof value === 'number' || value === null ? value : null;
    if (typeof value !== 'number' && value !== null) return null;
  }
  if ('snow48' in block) {
    const value = block.snow48;
    if (typeof value !== 'number' && value !== null) return null;
    reading.snow48 = typeof value === 'number' ? value : null;
  }
  return readSnow48In(reading);
}

export function formatInches(inches: number): string {
  const rounded = Math.round(inches * 100) / 100;
  return String(rounded);
}

export function plowReady(input: Snow48Input): boolean {
  const inches = readSnow48In(input);
  return inches !== null && inches >= PLOW_SNOW_THRESHOLD_IN;
}

export function plowChecklist(options?: { hideLindon?: boolean }): PlowChecklistItem[] {
  const texts = houseTexts();
  const items: PlowChecklistItem[] = [];
  for (const candidate of PLOW_TASKS) {
    if (options?.hideLindon && candidate.house === 'lindon') continue;
    const cites: string[] = [];
    let grounded = true;
    for (const needle of candidate.requires) {
      const found = cite(texts[candidate.house], needle);
      if (!found) {
        grounded = false;
        break;
      }
      cites.push(found);
    }
    if (!grounded || cites.length === 0) continue;
    items.push({
      id: candidate.id,
      house: candidate.house,
      label: candidate.label,
      grounds: cites[0]!,
    });
  }
  return items;
}

export function evaluatePlowDispatch(input: Snow48Input, options?: { hideLindon?: boolean }): PlowDispatch {
  const snow48In = readSnow48In(input);
  const ready = snow48In !== null && snow48In >= PLOW_SNOW_THRESHOLD_IN;
  const threshold = PLOW_SNOW_THRESHOLD_IN;
  let reason: string;
  if (snow48In === null) {
    reason = 'No live 48-hour snowfall reading, so the plow stays on standby.';
  } else if (ready) {
    reason = `${formatInches(snow48In)} in over 48 hours meets the ${threshold} in plow and de-ice trigger. Dispatch the driveway and walks.`;
  } else {
    reason = `${formatInches(snow48In)} in over 48 hours is under the ${threshold} in plow and de-ice trigger, so the plow stays on standby.`;
  }
  return {
    thresholdIn: threshold,
    snow48In,
    ready,
    checklistMode: ready ? 'dispatch' : 'standby',
    reason,
    includesCanyonRoadStatus: false,
    checklist: plowChecklist(options),
  };
}

export function parseCompletionLog(raw: string | null | undefined): CompletionLog {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const record = parsed as Record<string, unknown>;
  const source =
    record.completed && typeof record.completed === 'object' && !Array.isArray(record.completed)
      ? (record.completed as Record<string, unknown>)
      : record;
  const log: CompletionLog = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string' && ISO_STAMP.test(value)) log[key] = value;
  }
  return log;
}

export function withCompletion(log: CompletionLog, taskId: string, completedAt: string): CompletionLog {
  if (!taskId || !ISO_STAMP.test(completedAt)) return log;
  return { ...log, [taskId]: completedAt };
}

export function withoutCompletion(log: CompletionLog, taskId: string): CompletionLog {
  if (!(taskId in log)) return log;
  const next = { ...log };
  delete next[taskId];
  return next;
}

function csvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  if (/[",\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function tasksToCsv(tasks: readonly ScheduledTask[], log: CompletionLog, asOf: string): string {
  const header = ['house', 'house_label', 'wing', 'season', 'due_on', 'title', 'detail', 'status', 'completed_at', 'grounds'];
  const lines = [header.join(',')];
  for (const task of tasks) {
    const completedAt = log[task.id] ?? '';
    const row = [
      task.house,
      HOUSE_LABEL[task.house],
      task.wing ?? '',
      task.season,
      task.dueOn,
      task.title,
      task.detail,
      taskTiming(task.dueOn, asOf, completedAt || null),
      completedAt,
      task.grounds,
    ];
    lines.push(row.map(csvCell).join(','));
  }
  return lines.join('\n');
}

export function tasksToJson(tasks: readonly ScheduledTask[], log: CompletionLog, asOf: string): string {
  return JSON.stringify(
    {
      asOf,
      includesCanyonRoadStatus: false,
      tasks: tasks.map((task) => {
        const completedAt = log[task.id] ?? null;
        return {
          id: task.id,
          house: task.house,
          houseLabel: HOUSE_LABEL[task.house],
          wing: task.wing,
          season: task.season,
          dueOn: task.dueOn,
          title: task.title,
          detail: task.detail,
          grounds: task.grounds,
          steps: task.steps,
          status: taskTiming(task.dueOn, asOf, completedAt),
          completedAt,
        };
      }),
    },
    null,
    2,
  );
}
