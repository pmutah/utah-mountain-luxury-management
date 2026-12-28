import assert from 'node:assert/strict';
import test from 'node:test';
import { AGENT_TOOLS } from './tool-registry.ts';
import { sanitizeGeminiTools } from './gemini-agent.ts';
import { listMuseTools } from '../muse/catalog.ts';

function hasDroppedKey(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasDroppedKey);
  if (!value || typeof value !== 'object') return false;
  if ('additionalProperties' in (value as Record<string, unknown>)) return true;
  return Object.values(value as Record<string, unknown>).some(hasDroppedKey);
}

test('Gemini tool schemas drop additionalProperties before they are sent', () => {
  const tools = sanitizeGeminiTools([...AGENT_TOOLS, ...listMuseTools()]);
  assert.equal(hasDroppedKey(tools), false);
  const governance = tools.find((tool) => tool.name === 'site_governance');
  assert.ok(governance);
  const banner = (governance!.parameters.properties as Record<string, { type?: string }>).announcementBanner;
  assert.equal(banner?.type, 'object');
});
