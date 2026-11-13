import { buildPublicCalendar } from '../../api/book/availability';
import { buildPublicConditions } from './public-conditions';
import { denverToday } from '../../../src/lib/market/dates';
import type { HouseId } from '../../../src/lib/market/types';
import type { SettingsEnv } from '../kv';

/**
 * The calendar and the canyon, for the public tools.
 *
 * A calendar whose nights could not be read is `unread`. Callers must not turn that into "every night is free".
 */

export type PublicRead = {
  asOf: string;
  calendar: 'ready' | 'unread';
  taken: Partial<Record<HouseId, string[]>>;
  closed: Partial<Record<HouseId, string[]>>;
  snow48: number | null;
  riverCfs: number | null;
  advisory: string;
  alert: string | null;
};

function lists(value: unknown): Record<string, string[]> | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object') return null;
  return value as Record<string, string[]>;
}

export async function readPublic(env: SettingsEnv): Promise<PublicRead> {
  const asOf = denverToday();
  let calendar: 'ready' | 'unread' = 'unread';
  let taken: Partial<Record<HouseId, string[]>> = {};
  let closed: Partial<Record<HouseId, string[]>> = {};
  try {
    const payload = (await buildPublicCalendar(env, asOf)) as { nights?: unknown; closed?: unknown };
    const nights = lists(payload?.nights);
    const shut = lists(payload?.closed);
    if (nights && shut) {
      calendar = 'ready';
      taken = nights as Partial<Record<HouseId, string[]>>;
      closed = shut as Partial<Record<HouseId, string[]>>;
    }
  } catch {
    calendar = 'unread';
  }

  let snow48: number | null = null;
  let riverCfs: number | null = null;
  let advisory = '';
  let alert: string | null = null;
  try {
    const conditions = await buildPublicConditions(fetch);
    snow48 = conditions.sundance?.snow48 ?? null;
    riverCfs = conditions.river.ok ? conditions.river.cfs : null;
    advisory = conditions.advisory;
    alert = conditions.alerts[0]?.event ?? null;
    if (!conditions.ok && snow48 === null && riverCfs === null && !advisory) advisory = '';
  } catch {
    snow48 = null;
    riverCfs = null;
  }

  return { asOf, calendar, taken, closed, snow48, riverCfs, advisory, alert };
}
