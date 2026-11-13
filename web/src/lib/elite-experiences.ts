import { houseMenu, type UpsellOffer } from './upsells';
import type { HouseId } from './market/types';

/**
 * The add-on store.
 *
 * Priced rows are the four offers already published in `upsells.ts`. Everything else is a request with no
 * price, because no price has been published. Ordering one does not charge a card and does not book it.
 */

export type Experience = {
  id: string;
  name: string;
  detail: string;
  /** Null means no price is published. */
  price: number | null;
  priced: boolean;
};

const ASKED: { id: string; houses: HouseId[] | 'all'; name: string; detail: string }[] = [
  {
    id: 'chef',
    houses: 'all',
    name: 'Private chef',
    detail: 'Ask us to arrange a cook for one meal. No price is published, and nothing is booked until we confirm it in writing.',
  },
  {
    id: 'ski-delivery',
    houses: ['river', 'ranch', 'lindon'],
    name: 'Ski rental delivery',
    detail: 'Ask us about having skis dropped at the house. No price is published, and we do not take the rental ourselves.',
  },
  {
    id: 'mid-clean',
    houses: 'all',
    name: 'Mid-stay clean',
    detail: 'Ask for a clean during the stay. No guest price is published for it. The checkout clean is already part of the stay.',
  },
  {
    id: 'celebration',
    houses: 'all',
    name: 'Celebration setup',
    detail: 'Ask us to set a table or a greeting for an occasion. No price is published, and nothing is set up until we confirm it.',
  },
  {
    id: 'firewood',
    houses: ['ranch', 'river'],
    name: 'Firewood',
    detail: 'Ask for an extra load of firewood. No price is published.',
  },
];

function fromUpsell(offer: UpsellOffer): Experience {
  const detail = offer.detail.replace(/The door code still opens the day before check-in\. ?/gi, '').trim();
  return {
    id: offer.id,
    name: offer.name,
    detail: `${detail} The price is the published one. Sending this asks for it. Nothing is charged from this page.`,
    price: offer.price,
    priced: true,
  };
}

export function experienceMenu(house: HouseId): Experience[] {
  const priced = houseMenu(house).map(fromUpsell);
  const asked = ASKED.filter((row) => row.houses === 'all' || row.houses.includes(house)).map((row) => ({
    id: row.id,
    name: row.name,
    detail: row.detail,
    price: null,
    priced: false,
  }));
  return [...priced, ...asked];
}

export function experienceById(house: HouseId, id: string): Experience | null {
  return experienceMenu(house).find((row) => row.id === id) ?? null;
}

export const EXPERIENCE_ORDER_LINE =
  'This is a request. Nothing is charged, and it is not booked until a person confirms it.';
