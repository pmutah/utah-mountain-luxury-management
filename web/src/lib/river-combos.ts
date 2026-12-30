/**
 * Read-only views of the River combos and of the River property list. Host surfaces only:
 * combos are not offered on the guest storefront.
 */
import { hospitablePropertyFor } from './market/hospitable-properties';
import { RIVER_UNIT_DETAIL, type RiverAvailability, type RiverUnitId } from './river-units';
import {
  RIVER_COMBOS,
  RIVER_UNIT_PROPERTY_IDS,
  UNIT_PROPERTY_TO_RIVER_UNIT,
  stayPropertyName,
  type RiverCombo,
} from './stay-properties';

export type RiverComboView = RiverCombo & {
  hospitablePropertyId: string;
  /** Nights in the window when both units are free. */
  freeNights: number;
};

export function riverComboFreeNights(units: readonly RiverUnitId[], availability: RiverAvailability): string[] {
  const [first, ...rest] = units;
  if (!first) return [];
  const others = rest.map((unit) => new Set(availability.units[unit]));
  return availability.units[first].filter((night) => others.every((free) => free.has(night)));
}

export function riverComboViews(availability: RiverAvailability): RiverComboView[] {
  return RIVER_COMBOS.map((combo) => ({
    ...combo,
    hospitablePropertyId: hospitablePropertyFor(combo.id) ?? '',
    freeNights: riverComboFreeNights(combo.units, availability).length,
  }));
}

/** One River property on the snapshot. It carries no money, because rent is totalled once on `river`. */
export type RiverPropertyRow = {
  propertyId: string;
  name: string;
  kind: 'house' | 'unit' | 'combo';
  rollsUpTo: 'river';
  units: RiverUnitId[];
  sleeps?: number;
  beds?: number;
  baths?: number;
  upcomingStays: number;
};

export function riverPropertyRows(upcoming: ReadonlyArray<{ propertyId: string }>): RiverPropertyRow[] {
  const count = (id: string) => upcoming.filter((stay) => stay.propertyId === id).length;
  const rows: RiverPropertyRow[] = [
    { propertyId: 'river', name: stayPropertyName('river'), kind: 'house', rollsUpTo: 'river', units: [], upcomingStays: count('river') },
  ];
  for (const id of RIVER_UNIT_PROPERTY_IDS) {
    const unit = RIVER_UNIT_DETAIL.find((detail) => detail.id === UNIT_PROPERTY_TO_RIVER_UNIT[id])!;
    rows.push({
      propertyId: id,
      name: stayPropertyName(id),
      kind: 'unit',
      rollsUpTo: 'river',
      units: [unit.id],
      sleeps: unit.sleeps,
      beds: unit.beds,
      baths: unit.baths,
      upcomingStays: count(id),
    });
  }
  for (const combo of RIVER_COMBOS) {
    rows.push({
      propertyId: combo.id,
      name: combo.name,
      kind: 'combo',
      rollsUpTo: 'river',
      units: [...combo.units],
      sleeps: combo.sleeps,
      beds: combo.beds,
      baths: combo.baths,
      upcomingStays: count(combo.id),
    });
  }
  return rows;
}

export function riverPropertyLine(row: Pick<RiverPropertyRow, 'kind' | 'sleeps' | 'beds' | 'baths' | 'upcomingStays'>): string {
  const stays =
    row.upcomingStays === 0 ? 'No upcoming stays' : `${row.upcomingStays} upcoming ${row.upcomingStays === 1 ? 'stay' : 'stays'}`;
  const size = row.kind === 'house' ? 'Whole house' : `Sleeps ${row.sleeps} · ${row.beds} beds · ${row.baths} ${row.baths === 1 ? 'bath' : 'baths'}`;
  return `${size} · ${stays}`;
}
