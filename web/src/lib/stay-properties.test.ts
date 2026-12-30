import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanerPayForStay,
  houseOfStay,
  isStayPropertyId,
  riverUnitForStayProperty,
  stayBelongsToHouse,
} from './stay-properties.ts';

test('River unit property ids roll up to the River House', () => {
  assert.equal(isStayPropertyId('river-suite'), true);
  assert.equal(houseOfStay('river-suite'), 'river');
  assert.equal(houseOfStay('river-main'), 'river');
  assert.equal(houseOfStay('river-wing'), 'river');
  assert.equal(stayBelongsToHouse('river-suite', 'river'), true);
  assert.equal(stayBelongsToHouse('river-suite', 'ranch'), false);
  assert.equal(riverUnitForStayProperty('river-suite'), 'garage-suite');
  assert.equal(riverUnitForStayProperty('river-main'), 'main-lodge');
  assert.equal(riverUnitForStayProperty('river-wing'), 'recreation-wing');
});

test('cleaner pay for a River turn is $350, not the $600 guest cleaning fee', () => {
  assert.equal(cleanerPayForStay('river'), 350);
  assert.equal(cleanerPayForStay('river-suite'), 350);
  assert.equal(cleanerPayForStay('ranch'), 350);
  assert.equal(cleanerPayForStay('lindon'), 160);
});
