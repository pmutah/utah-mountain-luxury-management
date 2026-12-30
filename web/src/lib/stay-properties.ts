/**
 * Stay properties: the three whole houses, the three Riverhouse units, and the three River combos.
 *
 * P&L, owner split, and occupancy stay on the three houses. A unit stay is a child of `river`:
 * it occupies that unit, it is listed under that unit, and its rent rolls into the River House
 * once. A combo stay works the same way: it is one stay listed under the combo, it occupies its
 * two units, and its rent rolls into the River House once. Whole-house `river` stays keep blocking
 * every unit, which is what every booking recorded before the units were modeled already means.
 */
import type { RiverUnitId } from './river-units';

export const HOUSE_IDS = ['ranch', 'lindon', 'river'] as const;
export type HouseId = (typeof HOUSE_IDS)[number];

export const RIVER_UNIT_PROPERTY_IDS = ['river-main', 'river-wing', 'river-suite'] as const;
export type RiverUnitPropertyId = (typeof RIVER_UNIT_PROPERTY_IDS)[number];

/** Two-unit combinations sold as one listing. Ids join the unit ids above. */
export const RIVER_COMBO_PROPERTY_IDS = ['river-main-wing', 'river-main-suite', 'river-wing-suite'] as const;
export type RiverComboPropertyId = (typeof RIVER_COMBO_PROPERTY_IDS)[number];

/** Every stay property that rolls up to `river`. */
export const RIVER_CHILD_PROPERTY_IDS = [...RIVER_UNIT_PROPERTY_IDS, ...RIVER_COMBO_PROPERTY_IDS] as const;
export type RiverChildPropertyId = (typeof RIVER_CHILD_PROPERTY_IDS)[number];

export const STAY_PROPERTY_IDS = [...HOUSE_IDS, ...RIVER_CHILD_PROPERTY_IDS] as const;
export type StayPropertyId = (typeof STAY_PROPERTY_IDS)[number];

export const RIVER_UNIT_PROPERTY_NAMES: Record<RiverUnitPropertyId, string> = {
  'river-main': 'River Main Lodge',
  'river-wing': 'River Recreation Wing',
  'river-suite': 'River Garage Suite',
};

/** Spec ids (`river-suite`) map onto the existing Riverhouse unit ids (`garage-suite`). */
export const UNIT_PROPERTY_TO_RIVER_UNIT: Record<RiverUnitPropertyId, RiverUnitId> = {
  'river-main': 'main-lodge',
  'river-wing': 'recreation-wing',
  'river-suite': 'garage-suite',
};

export const RIVER_UNIT_TO_PROPERTY: Record<RiverUnitId, RiverUnitPropertyId> = {
  'main-lodge': 'river-main',
  'recreation-wing': 'river-wing',
  'garage-suite': 'river-suite',
};

/**
 * The River combos as created in Hospitable on 2026-12-30. They are unpublished and have no
 * Airbnb or Vrbo listing, so there is no listing id to record.
 *
 * `baseRate` and `cleaningFee` describe the Hospitable listing. Rent math does not read them:
 * combo revenue goes through the same River calculation as every other River stay.
 */
export type RiverCombo = {
  id: RiverComboPropertyId;
  name: string;
  /** Short label for narrow calendar rows. */
  shortName: string;
  units: readonly [RiverUnitId, RiverUnitId];
  baseRate: number;
  sleeps: number;
  beds: number;
  baths: number;
  address: string;
  cleaningFee: number;
  petFeePerDog: number;
  minNights: number;
  /** Minimum stay when check-in falls on Thursday, Friday, or Saturday. */
  minNightsThuSat: number;
};

const COMBO_TERMS = {
  address: '6802 East Fairfax Drive, Provo, UT 84604',
  cleaningFee: 350,
  petFeePerDog: 150,
  minNights: 2,
  minNightsThuSat: 3,
} as const;

export const RIVER_COMBOS: readonly RiverCombo[] = [
  {
    id: 'river-main-wing',
    name: 'River Main Lodge + Recreation Wing',
    shortName: 'Main + Rec',
    units: ['main-lodge', 'recreation-wing'],
    baseRate: 1280,
    sleeps: 18,
    beds: 11,
    baths: 6,
    ...COMBO_TERMS,
  },
  {
    id: 'river-main-suite',
    name: 'River Main Lodge + Garage Suite',
    shortName: 'Main + Garage',
    units: ['main-lodge', 'garage-suite'],
    baseRate: 1010,
    sleeps: 14,
    beds: 8,
    baths: 4,
    ...COMBO_TERMS,
  },
  {
    id: 'river-wing-suite',
    name: 'River Recreation Wing + Garage Suite',
    shortName: 'Rec + Garage',
    units: ['recreation-wing', 'garage-suite'],
    baseRate: 800,
    sleeps: 12,
    beds: 7,
    baths: 4,
    ...COMBO_TERMS,
  },
];

export function riverCombo(id: string): RiverCombo | null {
  return RIVER_COMBOS.find((combo) => combo.id === id) ?? null;
}

export function isHouseId(id: string): id is HouseId {
  return id === 'ranch' || id === 'lindon' || id === 'river';
}

export function isRiverUnitPropertyId(id: string): id is RiverUnitPropertyId {
  return id === 'river-main' || id === 'river-wing' || id === 'river-suite';
}

export function isRiverComboPropertyId(id: string): id is RiverComboPropertyId {
  return id === 'river-main-wing' || id === 'river-main-suite' || id === 'river-wing-suite';
}

/** A River unit or a River combo. */
export function isRiverChildPropertyId(id: string): id is RiverChildPropertyId {
  return isRiverUnitPropertyId(id) || isRiverComboPropertyId(id);
}

export function isStayPropertyId(id: string): id is StayPropertyId {
  return isHouseId(id) || isRiverChildPropertyId(id);
}

/** The P&L house a stay or expense belongs to. A River unit or combo rolls up to `river`. */
export function houseOfStay(id: string): HouseId | null {
  if (isHouseId(id)) return id;
  if (isRiverChildPropertyId(id)) return 'river';
  return null;
}

export function stayBelongsToHouse(stayPropertyId: string, house: string): boolean {
  return houseOfStay(stayPropertyId) === house;
}

/**
 * The house for views that match a stay to its house by exact id. A combo maps to `river` so its
 * stay and revenue reach those views. Every other id is returned unchanged.
 */
export function houseRollingUpCombos(id: string): string {
  return isRiverComboPropertyId(id) ? 'river' : id;
}

export function riverUnitForStayProperty(id: string): RiverUnitId | null {
  return isRiverUnitPropertyId(id) ? UNIT_PROPERTY_TO_RIVER_UNIT[id] : null;
}

/** The physical units a River unit or combo occupies. Empty for anything else. */
export function riverUnitsForStayProperty(id: string): RiverUnitId[] {
  if (isRiverUnitPropertyId(id)) return [UNIT_PROPERTY_TO_RIVER_UNIT[id]];
  if (isRiverComboPropertyId(id)) return [...riverCombo(id)!.units];
  return [];
}

export function stayPropertyName(id: string): string {
  if (id === 'ranch') return 'The Ranch House';
  if (id === 'lindon') return 'The Lindon House';
  if (id === 'river') return 'The River House';
  if (isRiverUnitPropertyId(id)) return RIVER_UNIT_PROPERTY_NAMES[id];
  if (isRiverComboPropertyId(id)) return riverCombo(id)!.name;
  return id;
}

/** Guest-facing cleaning fee. River units use the River House fee unless a unit rate names one. */
export function cleaningFeeForStay(propertyId: string, unitCleaning?: number | null): number {
  if (typeof unitCleaning === 'number' && unitCleaning > 0) return unitCleaning;
  const house = houseOfStay(propertyId);
  if (house === 'ranch') return 350;
  if (house === 'lindon') return 160;
  if (house === 'river') return 600;
  return 0;
}

/**
 * Cleaner pay for a completed turn. The River House Hospitable task pays $350; the guest
 * cleaning fee on the books is $600. UML records the cleaner amount, not Hospitable's $5 fee.
 */
export function cleanerPayForStay(propertyId: string): number {
  const house = houseOfStay(propertyId);
  if (house === 'ranch') return 350;
  if (house === 'lindon') return 160;
  if (house === 'river') return 350;
  return 0;
}

export const STANDING_CLEANER = {
  name: 'April Jenson',
  company: 'Bubbles Cleaning Solutions LLC',
} as const;

export const CLEANING_WINDOW = {
  startHour: 11,
  endHour: 16,
  timezone: 'America/Denver',
} as const;
