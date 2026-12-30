/**
 * Which Hospitable property each listing is.
 *
 * These are the only uuids this app may write to: a write to the wrong one changes another listing's calendar, and a typo
 * cannot be caught by shape because a uuid looks valid either way.
 *
 * The Ranch House is in the account. Its Hospitable title is "6 King Bedrooms, Sleeps 20, 8 Rooms, Bikes, HotTub" at
 * 270 East Center Street, Lindon — it does not contain the word Ranch — so the id below is what resolves it.
 */
import type { HouseId } from './types';
import { RIVER_UNIT_DETAIL, type RiverUnitId } from '../river-units';
import {
  RIVER_UNIT_TO_PROPERTY,
  isRiverComboPropertyId,
  type RiverComboPropertyId,
  type StayPropertyId,
} from '../stay-properties';

/** The whole-house listings, plus the three Riverhouse parts and the three River combos. */
export type HospitableListing = HouseId | RiverUnitId | RiverComboPropertyId;

const WHOLE_HOUSE: Partial<Record<HouseId, string>> = {
  lindon: '0d57d130-804d-459a-9c96-38cd4d3ea245',
  river: '012e8f6e-ff41-4619-b039-bf92d12d94ab',
  ranch: 'af57cd4f-e2ec-476e-b2a4-8f780a21749c',
};

/** The parts, mapped by their Riverhouse listing id, which is what the unit table already holds. */
const PARTS: Record<RiverUnitId, string> = {
  'main-lodge': 'd73579bd-8609-47c0-b23d-b6bb1ab2b286',
  'recreation-wing': '1cc29e25-2781-4e57-8c4e-b0b0f6aa4dbb',
  'garage-suite': '9694ff9e-6679-4d01-91e7-e6dcd3ef6735',
};

/** The two-unit combos, created unpublished in Hospitable on 2026-12-30. */
const COMBOS: Record<RiverComboPropertyId, string> = {
  'river-main-wing': 'e1e526e7-ad65-48f7-abe6-592dd64a437b',
  'river-main-suite': '4c840b17-725c-4cb8-81b0-3cc2774bda05',
  'river-wing-suite': 'd88f677b-6fa0-4e87-bfdf-051b0219f594',
};

/**
 * The uuid for a listing, or null when this account has no such property.
 *
 * Also accepts a raw uuid so a caller that already holds one does not have to re-map it.
 */
export function hospitablePropertyFor(listing: HospitableListing | string): string | null {
  if (listing === 'river-main') return PARTS['main-lodge'];
  if (listing === 'river-wing') return PARTS['recreation-wing'];
  if (listing === 'river-suite') return PARTS['garage-suite'];
  if (isRiverComboPropertyId(listing)) return COMBOS[listing];
  if ((RIVER_UNIT_DETAIL as readonly { id: string }[]).some((unit) => unit.id === listing)) {
    return PARTS[listing as RiverUnitId];
  }
  const whole = WHOLE_HOUSE[listing as HouseId];
  if (whole) return whole;
  // Already a uuid this account owns, so it is passed through.
  return Object.values(WHOLE_HOUSE).includes(listing) ||
    Object.values(PARTS).includes(listing) ||
    Object.values(COMBOS).includes(listing)
    ? listing
    : null;
}

const HOUSES: readonly HouseId[] = ['ranch', 'lindon', 'river'];

/** Whole-house listings with no property in this account. */
export function hospitableMissing(): string[] {
  return HOUSES.filter((house) => !WHOLE_HOUSE[house]);
}

const HOUSE_BY_PROPERTY = new Map<string, HouseId>();
for (const [house, id] of Object.entries(WHOLE_HOUSE)) {
  if (id) HOUSE_BY_PROPERTY.set(id, house as HouseId);
}
for (const id of Object.values(PARTS)) HOUSE_BY_PROPERTY.set(id, 'river');
for (const id of Object.values(COMBOS)) HOUSE_BY_PROPERTY.set(id, 'river');

/** The house a Hospitable property uuid belongs to. A River part is the River House. An unknown uuid is not guessed. */
export function houseForHospitableProperty(uuid: string): HouseId | null {
  return HOUSE_BY_PROPERTY.get(uuid) ?? null;
}

const STAY_BY_PROPERTY = new Map<string, StayPropertyId>();
for (const [house, id] of Object.entries(WHOLE_HOUSE)) {
  if (id) STAY_BY_PROPERTY.set(id, house as StayPropertyId);
}
for (const [unit, id] of Object.entries(PARTS)) {
  STAY_BY_PROPERTY.set(id, RIVER_UNIT_TO_PROPERTY[unit as RiverUnitId]);
}
for (const [combo, id] of Object.entries(COMBOS)) STAY_BY_PROPERTY.set(id, combo as RiverComboPropertyId);

/**
 * The UML stay property for a Hospitable uuid. A River part is `river-main` / `river-wing` /
 * `river-suite`, not collapsed onto `river`, so a Garage Suite booking is listed under the suite.
 * A combo booking is listed under its combo id.
 */
export function stayPropertyForHospitableProperty(uuid: string): StayPropertyId | null {
  return STAY_BY_PROPERTY.get(uuid) ?? null;
}

/** Property uuids to ask Hospitable about for one house. River includes its three parts and three combos. */
export function hospitablePropertyIdsForHouse(house: string): string[] {
  if (house === 'lindon') return WHOLE_HOUSE.lindon ? [WHOLE_HOUSE.lindon] : [];
  if (house === 'ranch') return WHOLE_HOUSE.ranch ? [WHOLE_HOUSE.ranch] : [];
  if (house === 'river') return [WHOLE_HOUSE.river, ...Object.values(PARTS), ...Object.values(COMBOS)].filter((id): id is string => Boolean(id));
  if (house === 'river-main') return [PARTS['main-lodge']];
  if (house === 'river-wing') return [PARTS['recreation-wing']];
  if (house === 'river-suite') return [PARTS['garage-suite']];
  if (isRiverComboPropertyId(house)) return [COMBOS[house]];
  return [];
}

/** Every property this account can read contacts for. */
export function hospitableContactPropertyIds(): string[] {
  return [...HOUSE_BY_PROPERTY.keys()];
}

/** One line naming what is mapped, for a status read. */
export function hospitableMapLine(): string {
  const whole = Object.entries(WHOLE_HOUSE).map(([house]) => house);
  return (
    `Hospitable properties: ${whole.join(', ')} whole house plus the three Riverhouse parts (${Object.keys(PARTS).join(', ')}) and the three River combos (${Object.keys(COMBOS).join(', ')}).`
  );
}
