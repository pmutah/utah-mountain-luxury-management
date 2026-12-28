import { isWeekendNight } from './dates';
import { riverSeasonOn } from './seasons';
import { listPriceForHostNet } from './stats';
import { AIRBNB_KEEP } from '../revenue-goals';
import type { HouseId } from './types';

/** Working published guest ask until the Hospitable calendar is connected. */
const PUBLISHED: Record<Exclude<HouseId, 'river'>, { weekend: number; weekday: number; floorHost: number }> = {
  ranch: { weekend: 890, weekday: 640, floorHost: 105 },
  lindon: { weekend: 249, weekday: 179, floorHost: 43 },
};

export type NightAsk = {
  /** Guest price on Airbnb, with the host fee grossed up. */
  guest: number;
  /** What the host keeps. A direct booking charges this, because there is no platform fee. */
  host: number;
  floorGuest: number;
  floorHost: number;
  season: string | null;
  lock: boolean;
  minNights: number;
  /** River is not offered before the first stay date. */
  closed: boolean;
};

/**
 * Playoff weekend only. A guest who arrives Thursday Dec 17 or Friday Dec 18, 2026 can book 2 nights
 * (the BYU–Indiana game is Friday night). Arrivals on Dec 19 through Jan 2 keep the Christmas 5-night rule.
 * The nights inside the stay are not lowered: a Saturday arrival still reads the holiday minimum.
 */
const PLAYOFF_TWO_NIGHT_ARRIVALS = new Set(['2026-12-17', '2026-12-18']);

/** Shortest stay this arrival can book. The playoff arrivals are the only exception to the rate card. */
export function arrivalMinNights(house: HouseId, checkIn: string, nights: readonly string[]): number {
  if (house === 'river' && PLAYOFF_TWO_NIGHT_ARRIVALS.has(checkIn)) return 2;
  let minimum = 1;
  for (const night of nights) minimum = Math.max(minimum, nightAsk(house, night).minNights);
  return minimum;
}

export function nightAsk(house: HouseId, iso: string, hostBase?: number): NightAsk {
  if (house === 'river') {
    const season = riverSeasonOn(iso);
    const weekend = isWeekendNight(iso);
    const host = typeof hostBase === 'number' && hostBase > 0 ? hostBase : weekend ? season.weekendHostNet : season.weekdayHostNet;
    return {
      guest: listPriceForHostNet(host),
      host,
      floorGuest: listPriceForHostNet(1500),
      floorHost: 1500,
      season: season.name,
      lock: season.holiday,
      minNights: weekend ? season.minWeekend : season.minWeekday,
      closed: iso < '2026-11-01',
    };
  }
  const published = PUBLISHED[house];
  const weekend = isWeekendNight(iso);
  const guest = weekend ? published.weekend : published.weekday;
  const host = typeof hostBase === 'number' && hostBase > 0 ? hostBase : Math.round(guest * AIRBNB_KEEP);
  return {
    guest: typeof hostBase === 'number' && hostBase > 0 ? listPriceForHostNet(hostBase) : guest,
    host,
    floorGuest: listPriceForHostNet(published.floorHost),
    floorHost: published.floorHost,
    season: null,
    lock: false,
    minNights: 1,
    closed: false,
  };
}
