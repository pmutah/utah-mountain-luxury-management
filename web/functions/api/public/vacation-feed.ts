import { corsJson } from '../../_lib/data';
import { vacationFeed } from '../../../src/lib/elite-feed';

/** Our listing feed. It is not a submission to Google Hotel Center. */
export const onRequestGet: PagesFunction = async ({ request }) => {
  const origin = new URL(request.url).origin;
  return corsJson(request, vacationFeed(origin), 200, { 'Cache-Control': 'public, max-age=300' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
