import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const read = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), 'utf8');

test('public booking pages stay focused on photos and pricing while post-booking tools live in StayApp', () => {
  const index = read('src', 'components', 'HouseSite.tsx');
  const listing = read('src', 'components', 'HouseListing.tsx');
  const card = read('src', 'components', 'DirectReserveCard.tsx');
  const stayApp = read('src', 'components', 'StayApp.tsx');

  // Booking pages must not carry heavy post-checkin telemetry, road-cam grids, snow tables, or bedroom planners.
  for (const [name, page] of [
    ['HouseSite.tsx', index],
    ['HouseListing.tsx', listing],
  ] as const) {
    assert.doesNotMatch(page, /CanyonConditionsBar/, `${name} carries the live telemetry/snow bar on the booking path`);
    assert.doesNotMatch(page, /CanyonPocketMap/, `${name} carries the road-cam/map explorer on the booking path`);
    assert.doesNotMatch(page, /UtahItineraryStudio/, `${name} carries the multi-day itinerary studio on the booking path`);
    assert.doesNotMatch(page, /GroupRoomPlanner/, `${name} carries the bedroom assignment form on the booking path`);
    assert.doesNotMatch(page, /HouseCompareMatrix/, `${name} carries the full comparison matrix on the booking path`);
    assert.doesNotMatch(page, /GuideDesk/, `${name} carries the guide Q&A desk on the booking path`);
  }

  // Secondary extras & arrival slots on the reserve card stay tucked inside a disclosure by default.
  assert.match(card, /data-bot="stay-options-drawer"/);

  // Meanwhile, the checked-in Guest App (/stay/:token) carries every post-booking tool in one place.
  assert.match(stayApp, /<CanyonConditionsBar/);
  assert.match(stayApp, /<CanyonPocketMap/);
  assert.match(stayApp, /<UtahItineraryStudio/);
  assert.match(stayApp, /data-bot="stay-room-planner"/);
  assert.match(stayApp, /<HouseGallery/);
  assert.match(stayApp, /<GuestConcierge/);
});
