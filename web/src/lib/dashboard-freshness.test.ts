/**
 * An open dashboard kept first-paint rent figures after the books had already moved.
 *
 * The API was live on every request. The page was not: it loaded once, never stamped the time, and
 * a GET could still be answered from the browser HTTP cache.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const root = process.cwd();
const app = readFileSync(join(root, 'src', 'App.tsx'), 'utf8');
const api = readFileSync(join(root, 'src', 'lib', 'api.ts'), 'utf8');
const header = readFileSync(join(root, 'src', 'components', 'Header.tsx'), 'utf8');
const rent = readFileSync(join(root, 'src', 'components', 'OwnerRentDesk.tsx'), 'utf8');

test('the dashboard stamps when the books were last read', () => {
  assert.match(app, /loadedAt/, 'the dashboard never records when it last loaded');
  assert.match(header, /Data as of/, 'the header never shows when the figures were read');
  assert.match(header, /data-bot="data-as-of"/);
  assert.match(header, /data-bot="dashboard-refresh"/);
});

test('an open dashboard refetches when it comes back, and on a five-minute clock', () => {
  assert.match(app, /visibilitychange/, 'returning to the tab does not refetch');
  assert.match(app, /60_000/, 'a return inside a minute would refetch on every glance');
  assert.match(app, /5 \* 60_000/, 'a page left open never refetches on its own');
  assert.match(app, /silent:\s*true/, 'a background refresh still flips the full-page loading state');
});

test('GET requests skip the browser HTTP cache', () => {
  const start = api.indexOf('async function request<T>');
  assert.ok(start > 0, 'request() moved');
  const body = api.slice(start, api.indexOf('function ifMatch', start));
  assert.match(body, /cache:\s*'no-store'/, 'a GET can still be answered from a cached JSON body');
});

test("this month's rent reloads with the dashboard stamp", () => {
  assert.match(rent, /refreshAt/, "This month's rent still loads only on first paint");
  assert.match(app, /refreshAt=\{loadedAt\?\.getTime\(\)\}/);
});
