import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPublicSiteControl } from './site-control-client.ts';

test('an open storefront can observe an owner change without a reload and does not regress on a stale read', async (t) => {
  let revision = 10;
  let enabled = false;
  const fetcher = t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, '/api/public/site-control');
    assert.equal(options.cache, 'no-store');
    return Response.json({ ok: true, version: revision, liveFlags: { 'availability-heatmap': enabled } });
  });
  const [first, shared] = await Promise.all([loadPublicSiteControl(), loadPublicSiteControl()]);
  assert.equal(fetcher.mock.callCount(), 1);
  assert.equal(first, shared);
  assert.equal(first?.liveFlags['availability-heatmap'], false);
  revision++;
  enabled = true;
  assert.equal((await loadPublicSiteControl())?.liveFlags['availability-heatmap'], true);
  revision--;
  enabled = false;
  assert.equal((await loadPublicSiteControl())?.liveFlags['availability-heatmap'], true);
  revision += 2;
  assert.equal((await loadPublicSiteControl())?.liveFlags['availability-heatmap'], false);
  fetcher.mock.mockImplementation(async () => Response.json({ ok: false, liveFlags: {} }));
  assert.equal(await loadPublicSiteControl(), null);
});
