/**
 * Public event-offer pages.
 *
 * Active landing copy only. No spend, no ROAS, no guest names, no tokens.
 */

import { corsJson } from '../../_lib/data';
import type { MarketingEnv } from '../../_lib/marketing-engine';
import { getOfferBySlug, listPublicOffers } from '../../_lib/marketing-engine';

const CACHE = { 'Cache-Control': 'public, max-age=30' };

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);

export const onRequestGet: PagesFunction<MarketingEnv> = async ({ request, env }) => {
  try {
    const slug = new URL(request.url).searchParams.get('slug');
    if (slug) {
      const offer = await getOfferBySlug(env, slug);
      if (!offer) return corsJson(request, { ok: false, error: 'No active offer with that slug.' }, 404);
      return corsJson(request, { ok: true, offer }, 200, CACHE);
    }
    const offers = await listPublicOffers(env);
    return corsJson(request, { ok: true, offers }, 200, CACHE);
  } catch {
    return corsJson(request, { ok: true, offers: [] }, 200, { 'Cache-Control': 'no-store' });
  }
};
