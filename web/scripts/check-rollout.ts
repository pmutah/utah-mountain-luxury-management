/** GET-only: npx tsx scripts/check-rollout.ts 0|1|2|3 [deployment origin] */
import assert from 'node:assert/strict';
import { defaultGovernanceState } from '../functions/_lib/muse/governance';

const stage = process.argv[2];
assert.match(stage ?? '', /^[0-3]$/, 'Choose rollout stage 0, 1, 2 or 3');
const origin = new URL(process.argv[3] ?? 'https://wilhite-portfolio.pages.dev').origin;
const rollout = ['availability-heatmap', 'spatial-3d-tour', 'ask-nora-concierge'];
const enabled = rollout.slice(0, Number(stage));
const expected = Object.fromEntries(defaultGovernanceState().modules.map(({ id }) => [id, enabled.includes(id)]));
assert.equal(Object.keys(expected).length, 24);

async function read(path: string, type: RegExp) {
  const res = await fetch(new URL(path, origin), {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20_000),
  });
  assert.equal(res.status, 200, `${path}: ${res.status}`);
  assert.match(res.headers.get('content-type') ?? '', type, path);
  return res.text();
}

const control = JSON.parse(await read(`/api/public/site-control?verify=${Date.now()}`, /application\/json/));
assert.equal(control.ok, true);
assert.ok(Number.isInteger(control.version) && control.version > 0);
assert.deepEqual(control.liveFlags, expected);
const html = await read('/houses/', /text\/html/);
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry, 'No storefront bundle');
const js = await read(entry, /javascript/);
await Promise.all([['HouseSite', 'houses-index'], ['HouseListing', 'house-page'], ['StayApp', 'stay-app']].map(
  async ([name, marker]) => {
    const file = js.match(new RegExp(`(?:assets/|\\./)(${name}-[\\w-]+\\.js)`))?.[1];
    assert.ok(file, `${name} not referenced by ${entry}`);
    const chunk = await read(`/assets/${file}`, /javascript/);
    assert.ok(chunk.includes(marker!), `${file}: missing ${marker}`);
    console.log(`${name}: ${file}`);
  },
));
console.log(`${origin} · revision ${control.version} · stage ${stage}: ${enabled.join(', ') || 'none'} on, ${24 - enabled.length} off`);
