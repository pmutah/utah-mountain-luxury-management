/**
 * Stay properties: the three whole houses, plus the three Riverhouse units.
 *
 * P&L, owner split, and occupancy stay on the three houses. A unit stay is a child of `river`:
 * it occupies that unit, it is listed under that unit, and its rent rolls into the River House
 * once. Whole-house `river` stays keep blocking every unit, which is what every booking recorded
 * before the units were modeled already means.
 */
import type { RiverUnitId } from './river-units';

export const HOUSE_IDS = ['ranch', 'lindon', 'river'] as const;
export type HouseId = (typeof HOUSE_IDS)[number];

export const RIVER_UNIT_PROPERTY_IDS = ['river-main', 'river-wing', 'river-suite'] as const;
export type RiverUnitPropertyId = (typeof RIVER_UNIT_PROPERTY_IDS)[number];

export const STAY_PROPERTY_IDS = [...HOUSE_IDS, ...RIVER_UNIT_PROPERTY_IDS] as const;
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

export function isHouseId(id: string): id is HouseId {
  return id === 'ranch' || id === 'lindon' || id === 'river';
}

export function isRiverUnitPropertyId(id: string): id is RiverUnitPropertyId {
  return id === 'river-main' || id === 'river-wing' || id === 'river-suite';
}

export function isStayPropertyId(id: string): id is StayPropertyId {
  return isHouseId(id) || isRiverUnitPropertyId(id);
}

/** The P&L house a stay or expense belongs to. A River unit rolls up to `river`. */
export function houseOfStay(id: string): HouseId | null {
  if (isHouseId(id)) return id;
  if (isRiverUnitPropertyId(id)) return 'river';
  return null;
}

export function stayBelongsToHouse(stayPropertyId: string, house: string): boolean {
  return houseOfStay(stayPropertyId) === house;
}

export function riverUnitForStayProperty(id: string): RiverUnitId | null {
  return isRiverUnitPropertyId(id) ? UNIT_PROPERTY_TO_RIVER_UNIT[id] : null;
}

export function stayPropertyName(id: string): string {
  if (id === 'ranch') return 'The Ranch House';
  if (id === 'lindon') return 'The Lindon House';
  if (id === 'river') return 'The River House';
  if (isRiverUnitPropertyId(id)) return RIVER_UNIT_PROPERTY_NAMES[id];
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
