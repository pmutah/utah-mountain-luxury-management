import { houseFacts, houseProfile } from './house-catalog';
import { SLEEPS } from './house-stay';
import type { HouseId } from './market/types';

/**
 * A listing feed for partners and assistants.
 *
 * Google's free booking links for vacation rentals are submitted through Hotel Center, and Hotel Center
 * onboards connectivity partners rather than a three-house manager directly. This feed is not submitted
 * there. Prices are left off on purpose: a price in a static file would go stale, and the quote on the
 * house page is the one a guest is actually given.
 */

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];
const NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const GOOGLE_VR_ELIGIBILITY =
  'Not submitted. Google Vacation Rentals free booking links go through Hotel Center, which takes connectivity partners. A three-house site does not get a direct price feed. Hospitable is the channel already connected, and that is where Google distribution would be turned on if it is offered there.';

export function vacationFeed(origin: string): {
  googleSubmission: 'not-submitted';
  eligibility: string;
  listings: {
    id: HouseId;
    name: string;
    sleeps: number;
    tagline: string;
    facts: { label: string; value: string }[];
    url: string;
    priceInFeed: false;
    availability: string;
  }[];
} {
  const base = origin.replace(/\/+$/, '');
  return {
    googleSubmission: 'not-submitted',
    eligibility: GOOGLE_VR_ELIGIBILITY,
    listings: HOUSES.map((id) => ({
      id,
      name: NAME[id],
      sleeps: SLEEPS[id],
      tagline: houseProfile(id).tagline,
      facts: houseFacts(id),
      url: `${base}/houses/${id}/`,
      priceInFeed: false,
      availability: `${base}/api/book/availability`,
    })),
  };
}
