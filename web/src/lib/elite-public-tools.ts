import { houseFacts, houseProfile } from './house-catalog';
import { housePageHref } from './house-page';
import { matchTrip } from './elite-match';
import { quoteStay } from './quote';
import { SLEEPS } from './house-stay';
import { searchHouses } from './house-search';
import type { YearPace } from './market/fill';
import type { HouseId } from './market/types';

/**
 * The public tool list an assistant can call.
 *
 * Read only. No guest data, no writes, no door codes. A price is returned only from `quoteStay`, the same
 * function the reserve card uses, and only when the calendar was read. A failed calendar read returns no price.
 */

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

export type PublicToolContext = {
  asOf: string;
  calendar: 'ready' | 'unread';
  taken: Partial<Record<HouseId, readonly string[]>>;
  closed: Partial<Record<HouseId, readonly string[]>>;
  snow48: number | null;
  riverCfs: number | null;
  advisory: string;
};

export type PublicTool = {
  name: 'list_houses' | 'check_availability' | 'quote_stay' | 'canyon_conditions';
  description: string;
};

export const PUBLIC_TOOLS: readonly PublicTool[] = [
  {
    name: 'list_houses',
    description: 'The three houses, how many each sleeps, and the page to book it. No prices.',
  },
  {
    name: 'check_availability',
    description: 'Whether a stay can be quoted. Does not hold the dates and does not return a price.',
  },
  {
    name: 'quote_stay',
    description: 'The direct total for one house, the same figure as the reserve card, before tax. Nothing is charged.',
  },
  {
    name: 'canyon_conditions',
    description: 'Sundance snowfall, Provo River flow, and any weather advisory. Never says the canyon road is open.',
  },
];

function houseId(value: unknown): HouseId | null {
  return value === 'river' || value === 'ranch' || value === 'lindon' ? value : null;
}

function day(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

export function runPublicTool(
  name: string,
  args: unknown,
  ctx: PublicToolContext,
): { ok: true; result: Record<string, unknown> } | { ok: false; reason: string } {
  const input = args && typeof args === 'object' ? (args as Record<string, unknown>) : {};
  if (name === 'list_houses') {
    return {
      ok: true,
      result: {
        houses: HOUSES.map((id) => ({
          id,
          name: id === 'river' ? 'The River House' : id === 'ranch' ? 'The Ranch House' : 'The Lindon House',
          sleeps: SLEEPS[id],
          tagline: houseProfile(id).tagline,
          facts: houseFacts(id),
          href: housePageHref(id),
        })),
        writes: false,
      },
    };
  }
  if (name === 'canyon_conditions') {
    const failed = ctx.snow48 === null && ctx.riverCfs === null && !ctx.advisory;
    return {
      ok: true,
      result: {
        read: failed ? 'failed' : 'live',
        snow48HoursInches: ctx.snow48,
        provoRiverCfs: ctx.riverCfs,
        advisory: ctx.advisory,
        roadOpen: false,
        road: 'This does not say the canyon road is open.',
        writes: false,
      },
    };
  }
  if (name === 'check_availability') {
    const checkIn = day(input.checkIn);
    const checkOut = day(input.checkOut);
    const guests = typeof input.guests === 'number' && Number.isInteger(input.guests) ? input.guests : null;
    if (!checkIn || !checkOut || guests === null) {
      return { ok: false, reason: 'checkIn, checkOut, and guests are required.' };
    }
    if (ctx.calendar !== 'ready') {
      return {
        ok: true,
        result: {
          calendar: 'unread',
          line: 'The calendar could not be read, so this does not say a house can be quoted.',
          writes: false,
        },
      };
    }
    const search = searchHouses(checkIn, checkOut, guests, undefined, ctx.taken, ctx.asOf, () => 'unknown' as YearPace, ctx.closed);
    return {
      ok: true,
      result: {
        calendar: 'ready',
        rows: search.rows.map((row) => ({ house: row.house, line: row.line, href: row.href })),
        together: search.together,
        writes: false,
        holds: false,
      },
    };
  }
  if (name === 'quote_stay') {
    const house = houseId(input.house);
    const checkIn = day(input.checkIn);
    const checkOut = day(input.checkOut);
    if (!house || !checkIn || !checkOut) return { ok: false, reason: 'house, checkIn, and checkOut are required.' };
    if (ctx.calendar !== 'ready') {
      return {
        ok: true,
        result: { calendar: 'unread', price: null, line: 'The calendar could not be read, so there is no price.', href: housePageHref(house, checkIn, checkOut) },
      };
    }
    const guests = typeof input.guests === 'number' && Number.isInteger(input.guests) ? input.guests : undefined;
    const quote = quoteStay(house, checkIn, checkOut, ctx.taken[house] ?? [], {
      asOf: ctx.asOf,
      pace: 'unknown',
      closed: ctx.closed[house] ?? [],
      ...(guests !== undefined ? { guests } : {}),
    });
    if (!quote.ok) {
      return { ok: true, result: { ok: false, price: null, reason: quote.reason, href: housePageHref(house, checkIn, checkOut, guests ? String(guests) : '') } };
    }
    return {
      ok: true,
      result: {
        ok: true,
        total: quote.stayTotal,
        lodging: quote.lodging,
        cleaning: quote.cleaning,
        nights: quote.nights.length,
        taxIncluded: false,
        charged: false,
        href: housePageHref(house, checkIn, checkOut, guests ? String(guests) : ''),
      },
    };
  }
  if (name === 'match_trip') {
    const question = typeof input.question === 'string' ? input.question : '';
    return { ok: true, result: { ...matchTrip({ question, asOf: ctx.asOf, calendar: ctx.calendar, taken: ctx.taken, closed: ctx.closed }), writes: false } };
  }
  return { ok: false, reason: 'That tool is not on the public list.' };
}

export function publicOpenApi(origin: string): Record<string, unknown> {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Utah Mountain Luxury — public booking',
      version: '1',
      description:
        'Read-only. Lists the houses, checks whether a stay can be quoted, quotes one stay at the same total as the website, and reads canyon conditions. It does not book, charge, or return a door code.',
    },
    servers: [{ url: origin }],
    paths: {
      '/api/public/mcp': {
        post: {
          summary: 'Call a public read-only tool',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    name: { type: 'string', enum: PUBLIC_TOOLS.map((tool) => tool.name) },
                    arguments: { type: 'object' },
                  },
                  required: ['name'],
                },
              },
            },
          },
        },
      },
      '/api/book/availability': { get: { summary: 'Booked, closed, and held nights. No guest names.' } },
      '/api/public/conditions': { get: { summary: 'Weather, Sundance snow, and Provo River flow.' } },
    },
  };
}
