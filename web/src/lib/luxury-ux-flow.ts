import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

/**
 * Guided guest journey for Utah Mountain Luxury.
 *
 * One obvious next step at a time. A date request is a 30-minute hold with no card.
 * Sleep counts are read from `SLEEPS` / `SLEEPS_TOGETHER` so a listing change cannot
 * leave a second number behind in this copy.
 */

export const EXPLORE_CTA = 'Explore houses';
export const HOLD_CTA = 'Hold your dates · No card upfront';
export const HOLD_REASSURANCE = 'Request a 30-minute hold · No card upfront';

export type JourneyStageId = 'discover' | 'compare' | 'hold_dates' | 'prepare_stay' | 'arrive_relax';

export type GuestPage = 'index' | 'house' | 'property' | 'stay';

export type EditorialSurface = 'index' | 'house';

export type GuestJourneyStage = {
  id: JourneyStageId;
  /** Ribbon label a guest can scan in one glance. */
  label: string;
  /** 0–100, strictly increasing across the five stages. */
  progress: number;
  cta: string;
  reassurance: string;
};

export type GuestJourneyContext = {
  page: GuestPage;
  houseId?: HouseId | null;
  /**
   * True when check-in and check-out are both filled, including a seeded opening
   * stay the guest can already see. Those dates are not a hold.
   */
  datesChosen?: boolean;
  /** True when the party size is a positive whole number. */
  guestsChosen?: boolean;
  /** Stay app only. Arrival notes are done. */
  preferencesReady?: boolean;
  /** Stay app link when one exists. Public pages use a guide or canyon anchor instead. */
  stayHref?: string;
};

export type NextBestAction = {
  stageId: JourneyStageId;
  label: string;
  href: string;
  reassurance: string;
  progress: number;
};

export type EditorialBeat = {
  id: string;
  anchor: string;
  title: string;
  intent: string;
};

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const GUEST_JOURNEY_STAGES: readonly GuestJourneyStage[] = [
  {
    id: 'discover',
    label: 'Discover',
    progress: 20,
    cta: EXPLORE_CTA,
    reassurance: `Three houses. River sleeps ${SLEEPS.river}. Ranch sleeps ${SLEEPS.ranch}. Lindon sleeps ${SLEEPS.lindon}. Ranch and River together sleep ${SLEEPS_TOGETHER}.`,
  },
  {
    id: 'compare',
    label: 'Match House',
    progress: 40,
    cta: 'Match a house',
    reassurance: 'The dates narrow three houses to one. Nothing is held until you ask.',
  },
  {
    id: 'hold_dates',
    label: '30-Min Hold',
    progress: 60,
    cta: HOLD_CTA,
    reassurance: HOLD_REASSURANCE,
  },
  {
    id: 'prepare_stay',
    label: 'Prepare Stay',
    progress: 80,
    cta: 'Prepare your arrival',
    reassurance: 'Arrival notes, parking, and the house guide live on your phone. No card on this step.',
  },
  {
    id: 'arrive_relax',
    label: 'Canyon Arrival',
    progress: 100,
    cta: 'Open your stay',
    reassurance: 'Directions, the house, and Nora are one tap away once you are on the stay.',
  },
];

const INDEX_CADENCE: readonly EditorialBeat[] = [
  {
    id: 'hero',
    anchor: '#hero',
    title: 'One promise',
    intent: 'A single display line and one honest photograph. The River rendering stays labeled as a rendering.',
  },
  {
    id: 'houses-grid',
    anchor: '#houses-grid',
    title: 'Three houses',
    intent: 'Photograph, name, sleep count, and one amenity line. The only cards on the first screen.',
  },
  {
    id: 'check-dates',
    anchor: '#check-dates',
    title: 'Dates',
    intent: 'One date bar after the pictures. A filled date is still not a hold.',
  },
  {
    id: 'compare-houses',
    anchor: '#compare-houses',
    title: 'Match',
    intent: 'One comparison once a party exists. It replaces a second stack of promise cards.',
  },
  {
    id: 'live-canyon',
    anchor: '#live-canyon',
    title: 'Canyon',
    intent: 'A single conditions strip, quiet enough to skip.',
  },
  {
    id: 'houses-group',
    anchor: '#houses-group',
    title: 'Both houses',
    intent: 'The River and Ranch together offer, after a guest already understands each house.',
  },
  {
    id: 'ask-guide',
    anchor: '#ask-guide',
    title: 'Nora',
    intent: 'One question at the end. Nora is help, not a second navigation.',
  },
];

const HOUSE_CADENCE: readonly EditorialBeat[] = [
  {
    id: 'photos',
    anchor: '#photos',
    title: 'Cinema',
    intent: 'The mosaic is the hero. The title sits on the photograph, not above a second sticky bar.',
  },
  {
    id: 'story',
    anchor: '#story',
    title: 'Editorial',
    intent: 'Two short paragraphs inside the editorial measure, in ink, then stop.',
  },
  {
    id: 'facts',
    anchor: '#facts',
    title: 'Facts',
    intent: 'A hairline strip for sleep count, check-in, and setting.',
  },
  {
    id: 'dates',
    anchor: '#dates',
    title: 'Hold',
    intent: 'The one decision. Sticky beside the story on a desk, and the floating dock on a phone.',
  },
  {
    id: 'rooms',
    anchor: '#rooms',
    title: 'Sleep',
    intent: 'Rooms and the floor diagram as one chapter.',
  },
  {
    id: 'amenities',
    anchor: '#amenities',
    title: 'House',
    intent: 'Amenities in groups, with air between groups.',
  },
  {
    id: 'canyon',
    anchor: '#canyon',
    title: 'Place',
    intent: 'The map, then a short list. The itinerary stays folded until someone asks.',
  },
  {
    id: 'rules',
    anchor: '#rules',
    title: 'Before you hold',
    intent: 'Rules and the short FAQ sit with the request, after the guest already wants the house.',
  },
];

export function stageById(id: JourneyStageId): GuestJourneyStage {
  const stage = GUEST_JOURNEY_STAGES.find((row) => row.id === id);
  if (!stage) throw new Error(`Unknown journey stage: ${id}`);
  return stage;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isHouseId(value: unknown): value is HouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function defaultBookingFormSelector(page: GuestPage): string {
  if (page === 'index') return '[data-bot="houses-search"]';
  if (page === 'house') return '[data-bot="reserve-card"]';
  if (page === 'property') return '[data-bot="property-book"]';
  return '';
}

type NormalizedJourney = {
  page: GuestPage;
  houseId: HouseId | null;
  datesChosen: boolean;
  guestsChosen: boolean;
  preferencesReady: boolean;
  stayHref: string;
};

function normalize(input: GuestJourneyContext): NormalizedJourney {
  return {
    page: input.page,
    houseId: isHouseId(input.houseId) ? input.houseId : null,
    datesChosen: input.datesChosen === true,
    guestsChosen: input.guestsChosen === true,
    preferencesReady: input.preferencesReady === true,
    stayHref: input.stayHref?.trim() ?? '',
  };
}

function action(stageId: JourneyStageId, label: string, href: string, reassurance?: string): NextBestAction {
  const stage = stageById(stageId);
  return {
    stageId,
    label,
    href,
    reassurance: reassurance ?? stage.reassurance,
    progress: stage.progress,
  };
}

/**
 * The single clearest next step for this page.
 * A hold is offered only after a house, dates, and a party are all known.
 */
export function resolveNextBestAction(input: GuestJourneyContext): NextBestAction {
  const context = normalize(input);

  if (context.page === 'stay') {
    if (context.preferencesReady) {
      return action('arrive_relax', 'Open your stay', context.stayHref || '#stay-home');
    }
    return action('prepare_stay', 'Prepare your arrival', context.stayHref || '#stay-prepare');
  }

  if (context.datesChosen && context.guestsChosen) {
    if (context.page === 'house') return action('hold_dates', HOLD_CTA, '#reserve', HOLD_REASSURANCE);
    if (context.page === 'property') return action('hold_dates', HOLD_CTA, '#book', HOLD_REASSURANCE);
    if (context.houseId) {
      return action('hold_dates', HOLD_CTA, `/houses/${context.houseId}/#reserve`, HOLD_REASSURANCE);
    }
    return action('compare', 'Match a house', '/houses/#compare-houses');
  }

  if (!context.datesChosen && context.page === 'index' && !context.guestsChosen) {
    return action('discover', EXPLORE_CTA, '/houses/#houses-grid');
  }

  if (!context.datesChosen) {
    const href = context.page === 'property' ? '#book' : context.page === 'house' ? '#dates' : '/houses/#check-dates';
    const stageId: JourneyStageId = context.page === 'index' ? 'discover' : 'compare';
    return action(stageId, 'Choose your dates', href, 'Pick the nights first. Nothing is held, and no card is taken.');
  }

  const href = context.page === 'property' ? '#book' : context.page === 'house' ? '#dates' : '/houses/#check-dates';
  const stageId: JourneyStageId = context.page === 'index' ? 'discover' : 'compare';
  return action(
    stageId,
    'Add your party',
    href,
    'Add how many are coming. The 30-minute hold starts only when you send the request. No card upfront.',
  );
}

/** Where a ribbon step jumps, from the page the guest is actually on. */
export function journeyStageHref(stageId: JourneyStageId, input: GuestJourneyContext): string {
  const context = normalize(input);
  if (stageId === 'discover') return '/houses/#houses-grid';
  if (stageId === 'compare') {
    if (context.page === 'house') return '#photos';
    if (context.page === 'property') return '#book';
    return '/houses/#compare-houses';
  }
  if (stageId === 'hold_dates') {
    if (context.page === 'property') return '#book';
    if (context.page === 'house') return '#reserve';
    if (context.houseId) return `/houses/${context.houseId}/#reserve`;
    return '/houses/#check-dates';
  }
  if (stageId === 'prepare_stay') {
    if (context.stayHref) return context.stayHref;
    if (context.page === 'stay') return '#stay-prepare';
    return '/houses/#ask-guide';
  }
  if (context.stayHref) return context.stayHref;
  if (context.page === 'stay') return '#stay-home';
  return '/houses/#live-canyon';
}

/**
 * Distraction-free reading order. Index keeps photographs ahead of the date bar.
 * A house page lets the photograph and a short story lead, then the hold.
 */
export function editorialSectionOrder(surface: EditorialSurface): readonly EditorialBeat[] {
  return surface === 'house' ? HOUSE_CADENCE : INDEX_CADENCE;
}

type IsoParts = { year: number; month: number; day: number; label: string };

function parseIso(value: string): IsoParts | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day, label: MONTHS[month - 1] ?? '' };
}

function dateSpan(checkIn: string, checkOut: string): string {
  const start = parseIso(checkIn);
  const end = parseIso(checkOut);
  if (!start || !end) return '';
  if (start.year === end.year && start.month === end.month) return `${start.label} ${start.day}–${end.day}`;
  return `${start.label} ${start.day}–${end.label} ${end.day}`;
}

function partyBit(guests: number | string | null | undefined): string {
  if (guests == null || guests === '') return '';
  const count = typeof guests === 'number' ? guests : Number(String(guests).trim());
  if (!Number.isInteger(count) || count < 1) return '';
  return count === 1 ? '1 guest' : `${count} guests`;
}

/**
 * One line for the floating dock: house (or the collection), sleep count, dates, party.
 * Sleep figures always come from `SLEEPS`.
 */
export function formatQuickSummaryBar(
  houseId: HouseId | null | undefined,
  checkIn: string,
  checkOut: string,
  guests: number | string | null | undefined,
): string {
  const house = isHouseId(houseId) ? HOUSE_LABEL[houseId] : 'Three houses';
  const sleeps = isHouseId(houseId)
    ? `sleeps ${SLEEPS[houseId]}`
    : `sleeps ${SLEEPS.river}, ${SLEEPS.ranch}, and ${SLEEPS.lindon}`;
  return [house, sleeps, dateSpan(checkIn, checkOut), partyBit(guests)].filter(Boolean).join(' · ');
}
