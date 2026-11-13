import { housePageHref } from './house-page';
import { houseProfile } from './house-catalog';
import { searchHouses } from './house-search';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { addDays } from './market/dates';
import type { YearPace } from './market/fill';
import type { HouseId } from './market/types';

/**
 * Nora on the public pages.
 *
 * She matches a question to a house from the published guide, and to dates only when a calendar was actually read.
 * She does not name a price. A question she cannot place is handed to a person.
 */

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];
const NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export type TripMatchHouse = { id: HouseId; name: string; href: string; line: string };

export type TripMatch = {
  answer: string;
  houses: TripMatchHouse[];
  together: { href: string; line: string } | null;
  /** True when the answer tells the guest a person has to take it from here. */
  person: boolean;
};

export type TripMatchInput = {
  question: string;
  asOf: string;
  calendar: 'ready' | 'unread';
  taken?: Partial<Record<HouseId, readonly string[]>>;
  closed?: Partial<Record<HouseId, readonly string[]>>;
};

function guestsIn(question: string): number | null {
  const named = question.match(/\b(\d{1,2})\s*(?:of us|people|guests|adults|person|ppl)\b/i);
  if (named) return Number(named[1]);
  const bare = question.match(/\b(\d{1,2})\b/);
  if (!bare) return null;
  const count = Number(bare[1]);
  return count >= 2 ? count : null;
}

function monthDates(question: string, asOf: string): { checkIn: string; checkOut: string } | null {
  const lower = question.toLowerCase();
  const index = MONTHS.findIndex((name) => lower.includes(name));
  if (index < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return null;
  const month = index + 1;
  const year = Number(asOf.slice(0, 4));
  const nowMonth = Number(asOf.slice(5, 7));
  const useYear = month > nowMonth || (month === nowMonth && asOf.slice(8) === '01') ? year : year + 1;
  const checkIn = `${useYear}-${String(month).padStart(2, '0')}-01`;
  if (!/first week/.test(lower)) return null;
  return { checkIn, checkOut: addDays(checkIn, 7) };
}

type Hint = { houses: HouseId[]; because: string };

function hintsFor(question: string): Hint[] {
  const lower = question.toLowerCase();
  const hints: Hint[] = [];
  const river = houseProfile('river');
  const ranch = houseProfile('ranch');
  const lindon = houseProfile('lindon');
  if (/\b(sundance|ski|skiing|snowboard)\b/.test(lower)) {
    hints.push({
      houses: ['river'],
      because: `${NAME.river} is the canyon house. ${river.setting}`,
    });
  }
  if (/\b(hot tub|sauna)\b/.test(lower)) {
    hints.push({
      houses: ['river', 'ranch'],
      because: `${NAME.river} and ${NAME.ranch} each publish a hot tub. ${NAME.lindon} does not.`,
    });
  }
  if (/\b(pool|aquatics|swim)\b/.test(lower)) {
    const detail = lindon.highlights.find((row) => /aquatics|pool/i.test(`${row.title} ${row.detail}`))?.detail ?? lindon.tagline;
    hints.push({ houses: ['lindon'], because: `${NAME.lindon}: ${detail}` });
  }
  if (/\b(game room|arcade|pool table)\b/.test(lower)) {
    const detail = ranch.highlights.find((row) => /game/i.test(row.title))?.detail ?? ranch.tagline;
    hints.push({ houses: ['ranch'], because: `${NAME.ranch}: ${detail}` });
  }
  if (/\b(wedding|walker|wadley)\b/.test(lower)) {
    const detail = ranch.highlights.find((row) => /Walker/i.test(row.detail))?.detail ?? '';
    hints.push({ houses: ['ranch', 'river'], because: detail ? `${NAME.ranch}: ${detail}` : ranch.tagline });
  }
  if (/\b(river|fishing|fly)\b/.test(lower)) {
    const detail = river.highlights.find((row) => /river/i.test(row.title))?.detail ?? river.tagline;
    hints.push({ houses: ['river'], because: detail });
  }
  if (/\b(byu|uvu)\b/.test(lower)) {
    const detail = lindon.highlights.find((row) => /BYU/i.test(row.detail))?.detail ?? lindon.setting;
    hints.push({ houses: ['lindon', 'ranch'], because: detail });
  }
  return hints;
}

function safe(line: string): string {
  if (line.includes('$') || /door\s*code|wi-?fi|password/i.test(line)) return '';
  return line.replace(/\bis open\b/gi, 'can be quoted');
}

export function matchTrip(input: TripMatchInput): TripMatch {
  const question = input.question.trim().slice(0, 400);
  const guests = guestsIn(question);
  const dates = monthDates(question, input.asOf);
  const hints = hintsFor(question);
  const wanted = new Set<HouseId>(hints.flatMap((hint) => hint.houses));

  if (guests !== null && guests > SLEEPS_TOGETHER) {
    return {
      answer: `We cannot house ${guests}. The River House and the Ranch House together sleep ${SLEEPS_TOGETHER}.`,
      houses: [],
      together: null,
      person: true,
    };
  }

  let ranked: HouseId[] = wanted.size > 0 ? HOUSES.filter((house) => wanted.has(house)) : [...HOUSES];
  if (guests !== null) {
    const fitting = ranked.filter((house) => SLEEPS[house] >= guests);
    if (fitting.length > 0) ranked = fitting;
  }
  if (guests !== null && guests > SLEEPS.river) ranked = ranked.filter((house) => house !== 'lindon');

  const guestText = guests !== null ? String(guests) : '';
  const checkIn = dates?.checkIn ?? '';
  const checkOut = dates?.checkOut ?? '';
  const search =
    dates && input.calendar === 'ready' && guests !== null
      ? searchHouses(
          checkIn,
          checkOut,
          guests,
          undefined,
          input.taken ?? {},
          input.asOf,
          () => 'unknown' as YearPace,
          input.closed,
        )
      : null;

  const houses: TripMatchHouse[] = ranked.map((id) => {
    const found = search?.rows.find((row) => row.house === id);
    const why = hints.find((hint) => hint.houses.includes(id))?.because ?? houseProfile(id).tagline;
    const line = safe(found?.line || `${NAME[id]} sleeps ${SLEEPS[id]}. ${why}`);
    return {
      id,
      name: NAME[id],
      href: housePageHref(id, checkIn, checkOut, guestText),
      line,
    };
  });

  const compound = guests !== null && guests > SLEEPS.river && guests <= SLEEPS_TOGETHER;
  const together = compound
    ? {
        href: housePageHref('river', checkIn, checkOut, guestText),
        line: safe(
          search?.together?.line ||
            `The River House and the Ranch House together sleep ${SLEEPS_TOGETHER}. The quote link does not hold the dates.`,
        ),
      }
    : null;

  if (hints.length === 0 && guests === null && !dates) {
    return {
      answer:
        'Tell Nora how many people are coming, and whether you want the river, a hot tub, the pool, or a game room. A person answers anything this cannot place.',
      houses: [],
      together: null,
      person: true,
    };
  }

  const calendarLine =
    input.calendar === 'unread'
      ? ' The calendar could not be read, so this does not say a house can be quoted.'
      : dates
        ? ' The first week of that month is the stay being checked. The link does not hold it.'
        : ' Pick dates on the house page. Nothing here holds a night.';
  const because = hints.map((hint) => hint.because).join(' ');
  return {
    answer: safe(`${because}${calendarLine}`.trim()) || 'A person can take this from here.',
    houses,
    together,
    person: houses.length === 0,
  };
}
