import { corsJson } from '../../_lib/data';
import { publicOpenApi } from '../../../src/lib/elite-public-tools';

/** The public booking description. Read only. */
export const onRequestGet: PagesFunction = async ({ request }) => {
  const origin = new URL(request.url).origin;
  return corsJson(request, publicOpenApi(origin), 200, { 'Cache-Control': 'public, max-age=300' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
