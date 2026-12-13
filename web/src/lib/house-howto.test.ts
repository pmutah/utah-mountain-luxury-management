import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HouseHowToDeck } from '../components/HouseHowToDeck.tsx';
import { houseProfile } from './house-catalog.ts';
import {
  filterHowToCards,
  formatNoraHelpNote,
  howToCards,
  howToCategories,
  STAY_CARD_PATH,
  type HowToCard,
  type HowToWing,
} from './house-howto.ts';
import { houseRules, quietHoursSentence } from './house-rules.ts';
import { houseCheckout, houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const WINGS = ['whole', 'main', 'rec', 'garage'] as const satisfies readonly HowToWing[];
const LEAK = /door\s*codes?|wi-?fi|\bwifi\b|passwords?|passcodes?|\$|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\+1\d{10}/i;

function corpus(house: HouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail, `${item.title}. ${item.detail}`]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...houseRules(house).map((rule) => rule.text),
    quietHoursSentence(house),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...houseCheckout(house),
    stay.arrival,
    stay.parking,
  ].join('\n');
}

function shown(card: HowToCard): string {
  return [card.title, card.summary, card.etiquette, card.published, card.scopeNote, ...card.steps, ...card.cited].join('\n');
}

function blob(cards: readonly HowToCard[]): string {
  return cards.map(shown).join('\n');
}

function card(cards: readonly HowToCard[], id: string): HowToCard {
  const found = cards.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

test('River whole house publishes sauna, hot tub, EV chargers, game garage, and septic', () => {
  const cards = howToCards('river', 'whole');
  assert.deepEqual(
    cards.map((item) => item.id),
    ['barrel-sauna', 'hot-tub', 'ev-chargers', 'game-garage', 'septic'],
  );
  const text = blob(cards);
  assert.match(text, /Barrel sauna/);
  assert.match(text, /Hot tub and barrel sauna/);
  assert.match(text, /Give the barrel sauna time to warm/);
  assert.match(text, /turn the barrel sauna off/i);
  assert.match(text, /Keep the lid on whenever nobody is in the water/);
  assert.match(text, /Leave the temperature where the house set it/);
  assert.match(text, /Three EV chargers/);
  assert.match(text, /Share the stalls/);
  assert.match(text, /Heated game garage/);
  assert.match(text, /About 850 sq ft of games and river gear/);
  const septic = houseRules('river').find((rule) => rule.id === 'septic');
  assert.ok(septic);
  assert.match(text, new RegExp(septic.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, /stagger long showers and laundry/i);
  assert.equal(cards.every((item) => item.wing === 'whole'), true);
  assert.equal(card(cards, 'barrel-sauna').grounds, 'house');
  assert.doesNotMatch(card(cards, 'barrel-sauna').steps[0] ?? '', /shared grounds/i);
});

test('River main lodge keeps the soak and the chargers outside the lodge', () => {
  const cards = howToCards('river', 'main');
  for (const id of ['barrel-sauna', 'hot-tub', 'ev-chargers'] as const) {
    const item = card(cards, id);
    assert.equal(item.grounds, 'house');
    assert.match(item.steps[0] ?? '', /not inside the main lodge/i);
    assert.doesNotMatch(item.steps[0] ?? '', /shared grounds/i);
    assert.doesNotMatch(item.summary, /not private to the recreation wing/i);
  }
  assert.match(card(cards, 'game-garage').summary, /not inside the main lodge/i);
  assert.match(card(cards, 'septic').summary, /including the main lodge/i);
});

test('River recreation wing labels shared-grounds amenities', () => {
  const cards = howToCards('river', 'rec');
  for (const id of ['barrel-sauna', 'hot-tub', 'ev-chargers'] as const) {
    const item = card(cards, id);
    assert.equal(item.grounds, 'shared');
    const text = `${item.summary}\n${item.steps[0] ?? ''}`;
    assert.match(text, /shared grounds/i);
    assert.match(text, /not private to the recreation wing/i);
  }
  const games = card(cards, 'game-garage');
  assert.equal(games.grounds, 'shared');
  assert.match(games.summary, /shared grounds/i);
  assert.match(games.summary, /not inside the recreation wing/i);
  const septic = card(cards, 'septic');
  assert.match(septic.summary, /recreation wing/i);
  assert.match(septic.summary, /not a private system/i);
  assert.match(septic.steps.join('\n'), /Only toilet paper goes in the toilets/);
});

test('River garage suite distinguishes shared grounds from the game garage', () => {
  const cards = howToCards('river', 'garage');
  for (const id of ['barrel-sauna', 'hot-tub', 'ev-chargers'] as const) {
    const item = card(cards, id);
    assert.equal(item.grounds, 'shared');
    const text = `${item.summary}\n${item.steps[0] ?? ''}`;
    assert.match(text, /shared grounds/i);
    assert.match(text, /not private to the garage suite/i);
  }
  const games = card(cards, 'game-garage');
  assert.equal(games.grounds, 'wing');
  assert.match(games.summary, /under the garage suite/i);
  assert.match(games.summary, /shared grounds/i);
  assert.match(games.summary, /barrel sauna/i);
  assert.match(games.summary, /hot tub/i);
  assert.match(games.summary, /Three EV chargers/);
  assert.match(card(cards, 'septic').summary, /garage suite/i);
  assert.match(card(cards, 'septic').summary, /not a private system/i);
});

test('Ranch has the pergola tub, gas fire pit, game room, and family gear only', () => {
  const cards = howToCards('ranch');
  assert.deepEqual(
    cards.map((item) => item.id),
    ['pergola-hot-tub', 'gas-fire-pit', 'game-room', 'family-gear'],
  );
  const text = blob(cards);
  assert.match(text, /Hot tub under a pergola/);
  assert.match(text, /Under a timber pergola strung with lights, open year round/);
  assert.match(text, /Keep the hot tub cover on when it is not in use/);
  assert.match(text, /No glass in or near the tub/);
  assert.match(text, /Kids with an adult only/);
  assert.match(text, /Put the hot tub cover back on/);
  assert.match(text, /Gas fire pit with seating/);
  assert.match(text, /Shut the gas fire pit off completely/);
  assert.match(text, /Quiet hours 10 PM to 6 AM/);
  assert.match(text, /A game room for the group/);
  assert.match(text, /Pool table/);
  assert.match(text, /Stand-up arcade/);
  assert.match(text, /rack the pool balls/i);
  assert.match(text, /Pack ’n play/);
  assert.match(text, /High chair/);
  assert.doesNotMatch(text, /sauna/i);
  assert.doesNotMatch(text, /EV charger/i);
  assert.equal(filterHowToCards(cards, 'sauna').length, 0);
  assert.equal(filterHowToCards(cards, 'EV charger').length, 0);
});

test('Lindon has the fireplace, grill, yard, quiet hours, and air conditioning only', () => {
  const cards = howToCards('lindon');
  assert.deepEqual(
    cards.map((item) => item.id),
    ['stone-fireplace', 'grill-yard', 'quiet-air'],
  );
  const text = blob(cards);
  assert.match(text, /Stone fireplace/);
  assert.match(text, /stone fireplace in the living room/i);
  assert.match(text, /Turn off lights and the fireplace, close windows/);
  assert.match(text, /Barbecue grill/);
  assert.match(text, /Fenced yard/);
  assert.match(text, /Close the gate/);
  assert.match(text, /Air conditioning/);
  assert.match(text, /Quiet hours 10 PM to 6 AM/);
  assert.match(text, /No smoking indoors/);
  assert.match(text, /No parties/);
  assert.doesNotMatch(text, /sauna/i);
  assert.doesNotMatch(text, /hot tub/i);
  assert.doesNotMatch(text, /EV charger/i);
  assert.equal(filterHowToCards(cards, 'sauna').length, 0);
  assert.equal(filterHowToCards(cards, 'hot tub').length, 0);
  assert.equal(filterHowToCards(cards, 'charger').length, 0);
});

test('a River wing is ignored at the Ranch and Lindon houses', () => {
  assert.deepEqual(
    howToCards('ranch', 'rec').map((item) => item.id),
    howToCards('ranch').map((item) => item.id),
  );
  assert.deepEqual(
    howToCards('lindon', 'garage').map((item) => item.id),
    howToCards('lindon').map((item) => item.id),
  );
  assert.equal(howToCards('ranch', 'garage').every((item) => item.wing === null), true);
  assert.equal(howToCards('cabin' as HouseId).length, 0);
});

test('every cited line is an exact published catalog, stay-guide, or house-rule substring', () => {
  for (const house of HOUSES) {
    const source = corpus(house);
    const wings = house === 'river' ? WINGS : [null];
    for (const wing of wings) {
      for (const item of howToCards(house, wing)) {
        assert.equal(item.house, house);
        assert.ok(item.cited.includes(item.published), `${item.id} published`);
        for (const line of item.cited) {
          assert.ok(source.includes(line), `${house} ${item.id} cited: ${line}`);
          assert.ok(shown(item).includes(line), `${item.id} hides ${line}`);
        }
      }
    }
  }
});

test('filterHowToCards matches every term and leaves the source list alone', () => {
  const cards = howToCards('river', 'whole');
  const ids = cards.map((item) => item.id);
  assert.deepEqual(
    filterHowToCards(cards, '   ').map((item) => item.id),
    ids,
  );
  assert.deepEqual(
    filterHowToCards(cards, 'BARREL SAUNA').map((item) => item.id),
    ['barrel-sauna', 'hot-tub'],
  );
  assert.deepEqual(filterHowToCards(cards, 'septic wipes').map((item) => item.id), ['septic']);
  assert.deepEqual(filterHowToCards(cards, 'barrel grill'), []);
  assert.deepEqual(
    filterHowToCards(howToCards('ranch'), "pack n play").map((item) => item.id),
    ['family-gear'],
  );
  assert.deepEqual(cards.map((item) => item.id), ids);
});

test('category chips narrow the same search', () => {
  const river = howToCards('river', 'rec');
  assert.deepEqual(howToCategories(river), ['soak', 'power', 'play', 'care']);
  assert.deepEqual(
    filterHowToCards(river, '', 'power').map((item) => item.id),
    ['ev-chargers'],
  );
  assert.deepEqual(filterHowToCards(river, 'sauna', 'power'), []);
  assert.deepEqual(filterHowToCards(river, 'sharing', 'power').map((item) => item.id), ['ev-chargers']);
  const lindon = howToCards('lindon');
  assert.deepEqual(howToCategories(lindon), ['outdoors', 'comfort']);
  assert.equal(howToCategories(lindon).includes('soak'), false);
  assert.equal(howToCategories(lindon).includes('power'), false);
  assert.deepEqual(filterHowToCards(lindon, 'grill', 'outdoors').map((item) => item.id), ['grill-yard']);
});

test('formatNoraHelpNote builds a one-tap troubleshooting message', () => {
  const river = formatNoraHelpNote('river', 'rec:barrel-sauna', 'It stays cold');
  assert.match(river, /Nora help note/);
  assert.match(river, /The River House/);
  assert.match(river, /Barrel sauna warm-up/);
  assert.match(river, /Published: Barrel sauna/);
  assert.match(river, /It stays cold/);
  assert.match(river, /shared grounds/i);
  assert.match(river, /not private to the recreation wing/i);
  assert.match(river, new RegExp(STAY_CARD_PATH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(river, /Ask Nora to help with this stay/);

  const garage = formatNoraHelpNote('river', 'garage:game-garage');
  assert.match(garage, /under the garage suite/i);
  assert.match(garage, /shared grounds/i);
  assert.match(garage, /Three EV chargers/);
  assert.match(garage, /The steps on this card did not clear the snag/);

  const ranch = formatNoraHelpNote('ranch', 'pergola-hot-tub', 'Cover will not seat');
  assert.match(ranch, /The Ranch House/);
  assert.match(ranch, /Pergola hot tub/);
  assert.match(ranch, /Cover will not seat/);
  assert.match(ranch, /Keep the hot tub cover on when it is not in use/);
  assert.doesNotMatch(ranch, /sauna|EV charger/i);

  const lindon = formatNoraHelpNote('lindon', 'quiet-air', 'The rooms will not cool');
  assert.match(lindon, /The Lindon House/);
  assert.match(lindon, /Air conditioning/);
  assert.match(lindon, /The rooms will not cool/);
  assert.doesNotMatch(lindon, /sauna|hot tub|EV charger/i);
});

test('formatNoraHelpNote drops secrets and unknown cards', () => {
  const leaked = formatNoraHelpNote('ranch', 'pergola-hot-tub', 'use password 1234 or call 801-555-0199 about $40');
  assert.match(leaked, /private detail was left off/i);
  assert.match(leaked, /\/stay\/:token\//);
  assert.doesNotMatch(leaked, /password|801-555-0199|\$40|1234/);
  assert.match(leaked, /Keep the hot tub cover on when it is not in use/);

  const missing = formatNoraHelpNote('lindon', 'rec:barrel-sauna', 'Need a hand');
  assert.match(missing, /The Lindon House/);
  assert.match(missing, /No matching how-to card/);
  assert.match(missing, /Need a hand/);
  assert.doesNotMatch(missing, /sauna|hot tub|EV charger|shared grounds/i);

  const blank = formatNoraHelpNote('nope' as HouseId, 'stone-fireplace');
  assert.match(blank, /This house/);
  assert.match(blank, /No matching how-to card/);
  assert.match(blank, /\/stay\/:token\//);
});

test('cards and Nora notes carry no door codes, network passwords, phone numbers, or prices', () => {
  const chunks: string[] = [];
  for (const house of HOUSES) {
    const wings = house === 'river' ? WINGS : [undefined];
    for (const wing of wings) {
      const cards = howToCards(house, wing);
      chunks.push(blob(cards));
      for (const item of cards) {
        chunks.push(formatNoraHelpNote(house, item.id));
        if (wing) chunks.push(formatNoraHelpNote(house, `${wing}:${item.id}`, 'The control did nothing'));
      }
    }
  }
  chunks.push(formatNoraHelpNote('river', 'whole:septic', '   '));
  const text = chunks.join('\n');
  assert.doesNotMatch(text, LEAK);
  assert.equal(text.includes(STAY_CARD_PATH), true);
});

test('the deck renders search, category chips, steps, and Copy Nora Help Note', () => {
  const lindon = renderToStaticMarkup(createElement(HouseHowToDeck, { house: 'lindon' }));
  assert.match(lindon, /data-bot="house-howto-deck"/);
  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /data-wing="house"/);
  assert.match(lindon, /data-bot="house-howto-search"/);
  assert.match(lindon, /data-bot="house-howto-note"/);
  assert.match(lindon, /data-bot="house-howto-category-comfort"/);
  assert.match(lindon, /data-bot="house-howto-category-outdoors"/);
  assert.doesNotMatch(lindon, /data-bot="house-howto-category-soak"/);
  assert.doesNotMatch(lindon, /data-bot="house-howto-category-power"/);
  assert.match(lindon, /data-bot="house-howto-copy-stone-fireplace"/);
  assert.match(lindon, /data-bot="house-howto-copy-grill-yard"/);
  assert.match(lindon, /data-bot="house-howto-copy-quiet-air"/);
  assert.match(lindon, /Copy Nora Help Note/);
  assert.match(lindon, /Alpine pine/);
  assert.match(lindon, /Fresh snow/);
  assert.doesNotMatch(lindon, /sauna|hot tub|EV charger/i);
  assert.doesNotMatch(lindon, LEAK);

  const ranch = renderToStaticMarkup(createElement(HouseHowToDeck, { house: 'ranch', wing: 'rec' }));
  assert.match(ranch, /data-wing="house"/);
  assert.match(ranch, /data-bot="house-howto-copy-pergola-hot-tub"/);
  assert.match(ranch, /data-bot="house-howto-steps-game-room"/);
  assert.doesNotMatch(ranch, /sauna|EV charger/i);
  assert.doesNotMatch(ranch, /shared grounds/i);

  const river = renderToStaticMarkup(createElement(HouseHowToDeck, { house: 'river', wing: 'rec' }));
  assert.match(river, /data-house="river"/);
  assert.match(river, /data-wing="rec"/);
  assert.match(river, /data-count="5"/);
  assert.match(river, /Recreation wing/);
  assert.match(river, /shared grounds/i);
  assert.match(river, /not private to the recreation wing/i);
  assert.match(river, /data-bot="house-howto-copy-ev-chargers"/);
  assert.match(river, /data-bot="house-howto-scope-barrel-sauna"/);
  assert.doesNotMatch(river, LEAK);
});
