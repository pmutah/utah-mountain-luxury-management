import { processInboundWebhook } from '../../../_lib/connectors';
import { corsJson } from '../../../_lib/data';
import type { SettingsEnv } from '../../../_lib/kv';
import { StorageReadError } from '../../../_lib/kv-json';

type Env = SettingsEnv;

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Public inbound webhook. The signature is the credential, so there is no host session.
 *
 * The body is read as text before it is parsed. `readJsonBody` calls `request.json()`,
 * which would rebuild the bytes and make an HMAC over the original payload fail.
 * A bad signature is 401. An unknown connector is 404. JSON that will not parse,
 * after a good signature, is 400.
 */
export const onRequestPost: PagesFunction<Env> = async (context) => {
  const rawId = context.params.id;
  const connectorId = (Array.isArray(rawId) ? rawId[0] : rawId ?? '').trim();
  const rawBody = await context.request.text();
  try {
    const result = await processInboundWebhook(context.env, {
      connectorId,
      rawBody,
      headers: context.request.headers,
    });
    return corsJson(context.request, result.body, result.status, NO_STORE);
  } catch (err) {
    if (err instanceof StorageReadError) {
      return corsJson(context.request, { error: 'Saved connectors could not be read. Nothing was written.' }, 503, NO_STORE);
    }
    return corsJson(context.request, { error: 'The webhook could not be accepted.' }, 500, NO_STORE);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
