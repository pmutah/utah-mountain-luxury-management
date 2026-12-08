import assert from 'node:assert/strict';
import test from 'node:test';
import { contactPatches, parseChannelGuests, type ChannelGuest, type StayContact } from './channel-contacts';
import { hospitablePropertyFor } from './market/hospitable-properties';

const LINDON = hospitablePropertyFor('lindon')!;
const RIVER_PART = hospitablePropertyFor('main-lodge')!;
const RESERVATION = '11111111-1111-4111-8111-111111111111';

function stay(patch: Partial<StayContact> = {}): StayContact {
  return {
    id: 'stay-1',
    propertyId: 'lindon',
    status: 'confirmed',
    confirmationCode: 'HMB9PP5E8F',
    ...patch,
  };
}

function guest(patch: Partial<ChannelGuest> = {}): ChannelGuest {
  return {
    id: RESERVATION,
    platform: 'airbnb',
    platformId: 'HMB9PP5E8F',
    propertyId: LINDON,
    status: 'accepted',
    email: 'guest@example.test',
    phone: '801-555-0101',
    ...patch,
  };
}

test('a confirmed Airbnb stay receives a missing email and phone when the code matches', () => {
  const patches = contactPatches([stay()], [guest()]);
  assert.deepEqual(patches, [{
    id: 'stay-1',
    patch: { guestEmail: 'guest@example.test', guestPhone: '801-555-0101' },
  }]);
});

test('a saved email is kept and a VRBO stay on a River part still matches', () => {
  const patches = contactPatches(
    [stay({ propertyId: 'river', guestEmail: 'kept@example.test', confirmationCode: 'VRBO123456' })],
    [guest({ platform: 'homeaway', platformId: 'VRBO123456', propertyId: RIVER_PART, email: 'other@example.test' })],
  );
  assert.deepEqual(patches, [{ id: 'stay-1', patch: { guestPhone: '801-555-0101' } }]);
});

test('a name and matching dates are not a match, and an unaccepted stay is skipped', () => {
  const named = stay({ confirmationCode: undefined, icalUid: 'calendar-1' });
  assert.deepEqual(contactPatches([named], [guest({ platformId: 'HMB9PP5E8F' })]), []);
  assert.deepEqual(contactPatches([stay()], [guest({ status: 'request' })]), []);
  assert.deepEqual(contactPatches([stay()], [guest({ platform: 'booking' })]), []);
  assert.deepEqual(contactPatches([stay({ status: 'cancelled' })], [guest()]), []);
  assert.deepEqual(contactPatches([stay({ propertyId: 'ranch' })], [guest()]), []);
});

test('two stays with the same code are left alone', () => {
  const patches = contactPatches(
    [stay(), stay({ id: 'stay-2' })],
    [guest()],
  );
  assert.deepEqual(patches, []);
});

test('an iCal uid that contains the reservation id can fill a missing confirmation code', () => {
  const patches = contactPatches(
    [stay({ confirmationCode: undefined, icalUid: `${RESERVATION}@reservations.hospitable.com` })],
    [guest()],
  );
  assert.equal(patches[0]?.patch.confirmationCode, 'HMB9PP5E8F');
  assert.equal(patches[0]?.patch.guestEmail, 'guest@example.test');
});

test('the guest include is read from a reservations page', () => {
  const parsed = parseChannelGuests({
    data: [{
      id: RESERVATION,
      platform: 'airbnb',
      platform_id: 'HMB9PP5E8F',
      property: { id: LINDON },
      reservation_status: { current: { category: 'accepted' } },
      guest: { email: ' guest@example.test ', phone_numbers: ['+18015550101'] },
    }, {
      id: '22222222-2222-4222-8222-222222222222',
      platform: 'direct',
      platform_id: 'DIRECT1',
    }],
  });
  assert.deepEqual(parsed, [{
    id: RESERVATION,
    platform: 'airbnb',
    platformId: 'HMB9PP5E8F',
    propertyId: LINDON,
    status: 'accepted',
    email: 'guest@example.test',
    phone: '+18015550101',
  }]);
});
