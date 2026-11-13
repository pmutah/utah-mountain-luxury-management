import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { readPublic } from '../../_lib/platform/public-read';
import type { SettingsEnv } from '../../_lib/kv';
import { PUBLIC_TOOLS, runPublicTool } from '../../../src/lib/elite-public-tools';

/** Public read-only tools. No guest rows, no writes, no door codes. */
export const onRequestGet: PagesFunction = async ({ request }) => {
  return corsJson(request, { tools: PUBLIC_TOOLS, writes: false }, 200, { 'Cache-Control': 'public, max-age=300' });
};

export const onRequestPost: PagesFunction<SettingsEnv> = async ({ request, env }) => {
  const read = await readJsonBody<{ name?: unknown; arguments?: unknown; params?: { name?: unknown; arguments?: unknown } }>(request);
  if (!read.ok) return read.response;
  const name = typeof read.body.name === 'string' ? read.body.name : typeof read.body.params?.name === 'string' ? read.body.params.name : '';
  const args = read.body.arguments ?? read.body.params?.arguments ?? {};
  const live = await readPublic(env);
  const result = runPublicTool(name, args, live);
  if (!result.ok) return corsJson(request, { error: result.reason, writes: false }, 400);
  return corsJson(request, { result: result.result, writes: false }, 200, { 'Cache-Control': 'no-store' });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
