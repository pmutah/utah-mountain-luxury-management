import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import { eventHoldLine, quietHoursSentence, quoteActionLine } from './house-rules.ts';
import { houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  ARRIVAL_WINDOWS,
  OCCASIONS,
  PRE_ARRIVAL_BRIEF_TITLE,
  PRE_ARRIVAL_CLOSING,
  PRE_ARRIVAL_TURNAROUND,
  availableWishes,
  decodePreArrivalHash,
  earlyRequestClock,
  encodePreArrivalHash,
  evChargerHighlight,
  formatNoraBrief,
  lateRequestClock,
  normalizePreArrival,
  preArrivalShareHref,
  publishedStayClocks,
  scopeHouses,
  wishAllowed,
  type NoraWishId,
  type PreArrivalIntake,
  type PreArrivalScope,
} from './pre-arrival-intake.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const;
const SCOPES: PreArrivalScope[] = ['river', 'ranch', 'lindon', 'together'];
const PHONE = /(?:\+?1[-.\s]*)?(?:\(?\d{3}\)?[-.\s]*)\d{3}[-.\s]*\d{4}/;
const SECRET = /door\s*code|wi-?fi|password|passcode/i;

function catalogItem(house: HouseId, pattern: RegExp): string | undefined {
  return houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((item) => pattern.test(item));
}

function fullIntake(overrides: Partial<PreArrivalIntake> = {}): PreArrivalIntake {
  return normalizePreArrival({
    house: 'river',
    guestName: 'Ada Lane',
    occasion: 'reunion',
    arrivalWindow: 'standard',
    party: { infantsToddlers: false, mainFloorMobility: false, evDrivers: false },
    wishes: [],
    note: '',
    arriveOn: '',
    leaveOn: '',
    ...overrides,
  });
}

function assertBriefIsQuiet(brief: string, label: string): void {
  assert.equal(brief.includes('$'), false, label);
  assert.equal(SECRET.test(brief), false, label);
  assert.equal(PHONE.test(brief), false, label);
  assert.equal(brief.includes('911'), false, label);
  assert.equal(/\bfee\b/i.test(brief), false, label);
  assert.equal(/\bcharged\b/i.test(brief), false, label);
  assert.equal(/instant(?:ly)?\s+book/i.test(brief), false, label);
  assert.equal(/you(?:'|’)re booked|you are booked/i.test(brief), false, label);
  assert.equal(/reservation is confirmed/i.test(brief), false, label);
  assert.equal(/guaranteed early|guaranteed late/i.test(brief), false, label);
  assert.equal(brief.startsWith(PRE_ARRIVAL_BRIEF_TITLE), true, label);
  assert.equal(brief.endsWith(PRE_ARRIVAL_CLOSING), true, label);
}

test('sauna and hot tub wishes follow the published amenities', () => {
  assert.equal(wishAllowed('ranch', 'sauna'), false);
  assert.equal(wishAllowed('lindon', 'sauna'), false);
  assert.equal(wishAllowed('river', 'sauna'), true);
  assert.equal(wishAllowed('together', 'sauna'), true);
  assert.equal(availableWishes('ranch').includes('sauna'), false);
  assert.equal(availableWishes('lindon').includes('sauna'), false);
  assert.equal(wishAllowed('lindon', 'hot-tub'), false);
  assert.equal(availableWishes('lindon').includes('hot-tub'), false);
  assert.equal(wishAllowed('ranch', 'hot-tub'), true);
  assert.equal(wishAllowed('river', 'hot-tub'), true);
  assert.equal(wishAllowed('together', 'hot-tub'), true);
  for (const scope of SCOPES) {
    assert.equal(wishAllowed(scope, 'private-chef'), true, scope);
    assert.equal(wishAllowed(scope, 'grocery-delivery'), true, scope);
  }
  assert.deepEqual(scopeHouses('together'), ['ranch', 'river']);
  assert.deepEqual(scopeHouses('lindon'), ['lindon']);
});

test('a Ranch brief can name the hot tub and cannot name a sauna', () => {
  const brief = formatNoraBrief(
    fullIntake({
      house: 'ranch',
      wishes: ['sauna', 'hot-tub'],
      occasion: 'retreat',
    }),
  );
  assert.match(brief, /hot tub/i);
  assert.match(brief, /Keep the hot tub cover on/);
  assert.equal(/sauna/i.test(brief), false);
  assertBriefIsQuiet(brief, 'ranch tub');
});

test('Lindon drops hot tub and sauna wishes', () => {
  const brief = formatNoraBrief(
    fullIntake({
      house: 'lindon',
      wishes: ['hot-tub', 'sauna', 'private-chef', 'grocery-delivery'],
      occasion: 'anniversary',
    }),
  );
  assert.equal(/hot tub/i.test(brief), false);
  assert.equal(/sauna/i.test(brief), false);
  assert.match(brief, /private chef/i);
  assert.match(brief, /Nothing is ordered/);
  assert.equal(encodePreArrivalHash(fullIntake({ house: 'lindon', wishes: ['hot-tub', 'sauna'] })).includes('n='), false);
});

test('the River brief names its sauna and hot tub without the Ranch cover rule', () => {
  const sauna = catalogItem('river', /\bsauna\b/i);
  const tub = catalogItem('river', /\bhot tub\b/i);
  assert.ok(sauna);
  assert.ok(tub);
  const brief = formatNoraBrief(fullIntake({ house: 'river', wishes: ['sauna', 'hot-tub'], occasion: 'retreat' }));
  assert.match(brief, new RegExp(sauna.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
  assert.match(brief, /hot tub/i);
  assert.equal(brief.includes('Keep the hot tub cover'), false);
  const off = formatNoraBrief(fullIntake({ house: 'river', wishes: [], occasion: 'quiet-escape' }));
  assert.equal(/sauna/i.test(off), false);
  assert.equal(/hot tub/i.test(off), false);
});

test('EV chargers are highlighted only for River and for Ranch plus River', () => {
  const ev = catalogItem('river', /\bEV chargers?\b/i);
  assert.ok(ev);
  const evPattern = new RegExp(ev.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  assert.equal(evChargerHighlight('ranch'), null);
  assert.equal(evChargerHighlight('lindon'), null);
  assert.match(evChargerHighlight('river') ?? '', evPattern);
  const together = evChargerHighlight('together') ?? '';
  const sentences = together.split(/(?<=\.)\s+/);
  assert.ok(sentences.some((sentence) => /River House/.test(sentence) && evPattern.test(sentence)));
  assert.ok(sentences.some((sentence) => /Ranch House/.test(sentence) && !/charger/i.test(sentence)));

  for (const house of ['ranch', 'lindon'] as const) {
    const brief = formatNoraBrief(
      fullIntake({
        house,
        party: { infantsToddlers: false, mainFloorMobility: false, evDrivers: true },
      }),
    );
    assert.equal(evPattern.test(brief), false, house);
    assert.equal(/charger/i.test(brief), false, house);
    assert.match(brief, /does not include charging/);
  }

  const river = formatNoraBrief(
    fullIntake({
      house: 'river',
      party: { infantsToddlers: false, mainFloorMobility: false, evDrivers: true },
    }),
  );
  assert.match(river, evPattern);
  const quiet = formatNoraBrief(fullIntake({ house: 'river', party: { infantsToddlers: false, mainFloorMobility: false, evDrivers: false } }));
  assert.equal(evPattern.test(quiet), false);

  const both = formatNoraBrief(
    fullIntake({
      house: 'together',
      party: { infantsToddlers: false, mainFloorMobility: false, evDrivers: true },
    }),
  );
  const lines = both.split('\n');
  assert.ok(lines.some((line) => /River House/.test(line) && evPattern.test(line)));
  assert.equal(
    lines.some((line) => /Ranch House/.test(line) && /charger/i.test(line)),
    false,
  );
});

test('published clocks stay on the house guide and flex times stay requests', () => {
  assert.equal(earlyRequestClock(), '1:00 PM');
  assert.equal(lateRequestClock(), '2:00 PM');
  for (const house of HOUSES) {
    const stay = houseStay(house);
    assert.ok(quoteActionLine(false, 'arrival').includes(stay.checkIn), house);
    assert.ok(quoteActionLine(false, 'departure').includes(stay.checkOut), house);
    const clocks = publishedStayClocks(house);
    assert.equal(clocks.aligned, true);
    assert.equal(clocks.checkIn, stay.checkIn);
    assert.equal(clocks.checkOut, stay.checkOut);
    const standard = formatNoraBrief(fullIntake({ house, arrivalWindow: 'standard' }));
    assert.ok(standard.includes(stay.checkIn), house);
    assert.ok(standard.includes(stay.checkOut), house);
    assert.ok(standard.includes(PRE_ARRIVAL_TURNAROUND), house);
    assert.match(standard, /This window stays on the published check-in and checkout/);
    assert.equal(standard.includes('is a request only'), false, house);
    assert.equal(standard.includes('1:00 PM'), false, house);
    assert.equal(standard.includes('2:00 PM'), false, house);
  }
  assert.equal(publishedStayClocks('together').aligned, true);

  const early = formatNoraBrief(fullIntake({ house: 'river', arrivalWindow: 'early-request' }));
  assert.match(early, /Early check-in at 1:00 PM is a request only/);
  assert.match(early, /turnaround availability/);
  assert.match(early, /never guaranteed/);
  assert.equal(early.includes('2:00 PM'), false);

  const late = formatNoraBrief(fullIntake({ house: 'ranch', arrivalWindow: 'late-request' }));
  assert.match(late, /Late checkout at 2:00 PM is a request only/);
  assert.match(late, /never guaranteed/);
  assert.equal(late.includes('1:00 PM'), false);

  const both = formatNoraBrief(fullIntake({ house: 'lindon', arrivalWindow: 'early-and-late' }));
  assert.match(both, /1:00 PM/);
  assert.match(both, /2:00 PM/);
  assert.match(both, /never guaranteed/);
  assert.match(both, /This note does not hold a time/);

  const later = formatNoraBrief(fullIntake({ house: 'river', arrivalWindow: 'after-check-in' }));
  assert.match(later, /arrive after 4:00 PM/i);
  assert.equal(later.includes('is a request only'), false);
  assert.ok(later.includes(PRE_ARRIVAL_TURNAROUND));
});

test('the hash round-trips a full intake', () => {
  const intake = fullIntake({
    house: 'together',
    guestName: 'José Ada',
    occasion: 'ski-week',
    arrivalWindow: 'early-and-late',
    party: { infantsToddlers: true, mainFloorMobility: true, evDrivers: true },
    wishes: ['sauna', 'private-chef', 'grocery-delivery', 'hot-tub'],
    note: 'A quiet dinner after skiing.',
    arriveOn: '2026-12-18',
    leaveOn: '2026-12-22',
  });
  const hash = encodePreArrivalHash(intake);
  assert.equal(hash.startsWith('pa1.'), true);
  assert.equal(hash.includes('#'), false);
  assert.deepEqual(decodePreArrivalHash(hash), intake);
  assert.deepEqual(decodePreArrivalHash(`#${hash}`), intake);
  assert.equal(encodePreArrivalHash(decodePreArrivalHash(hash) ?? {}), hash);
  assert.match(hash, /(?:^|&)n=cgts(?:&|$)/);
  assert.match(hash, /(?:^|&)p=ime(?:&|$)/);
  const again = formatNoraBrief(intake);
  assert.equal(formatNoraBrief(intake), again);
  assert.match(again, /December 18, 2026/);
  assert.match(again, /December 22, 2026/);
  assert.match(again, /They do not show the house is open/);
});

test('a share link and a full URL decode back to the same intake', () => {
  const intake = fullIntake({ house: 'ranch', occasion: 'birthday', guestName: 'Mina' });
  const href = preArrivalShareHref(intake, 'https://utahmountainluxury.com/houses/ranch/?in=1');
  assert.match(href, /^https:\/\/utahmountainluxury\.com\/houses\/ranch\/\?in=1#pa1\./);
  assert.deepEqual(decodePreArrivalHash(href), intake);
  assert.deepEqual(decodePreArrivalHash(`  ${href}  `), intake);
});

test('corrupt hashes return null and do not throw', () => {
  const junk = [
    '',
    '#',
    'pa1',
    'pa1.',
    '%%%',
    '#%%%',
    'null',
    '{}',
    'pa2.h=ri&o=qe&w=st',
    'pa1.h=nope&o=qe&w=st',
    'pa1.h=ri&o=zz&w=st',
    'pa1.h=ri&o=qe',
    'pa1.h=ri&o=qe&w=no',
    'pa1.h=ri&h=ra&o=qe&w=st',
    'pa1.h=ri&o=qe&w=st&z=1',
    'pa1.h=ri&o=qe&w=st&g=%',
    'pa1.h=ri&o=qe&w=st&g=%E0%A4%A',
    'pa1.h=ri&o=qe&w=st&n=ss',
    'pa1.h=ri&o=qe&w=st&n=z',
    'pa1.h=ri&o=qe&w=st&p=ii',
    'pa1.h=ri&o=qe&w=st&',
  ];
  for (const fragment of junk) {
    assert.doesNotThrow(() => decodePreArrivalHash(fragment), fragment);
    assert.equal(decodePreArrivalHash(fragment), null, fragment);
  }
  assert.equal(decodePreArrivalHash(null), null);
  assert.equal(decodePreArrivalHash(undefined), null);
});

test('dishonest wishes and bad dates are dropped instead of kept', () => {
  const lindon = decodePreArrivalHash('pa1.h=li&o=qe&w=st&n=ts');
  assert.ok(lindon);
  assert.deepEqual(lindon.wishes, []);
  assert.equal(/sauna|hot tub/i.test(formatNoraBrief(lindon)), false);
  assert.equal(encodePreArrivalHash(lindon).includes('n='), false);

  const ranch = decodePreArrivalHash('pa1.h=ra&o=rt&w=st&n=st');
  assert.ok(ranch);
  assert.deepEqual(ranch.wishes, ['hot-tub']);
  assert.match(encodePreArrivalHash(ranch), /(?:^|&)n=t(?:&|$)/);

  const river = decodePreArrivalHash('pa1.h=ri&o=qe&w=st&n=st');
  assert.deepEqual(river?.wishes, ['hot-tub', 'sauna']);
  assert.match(encodePreArrivalHash(river ?? {}), /(?:^|&)n=ts(?:&|$)/);

  const dates = decodePreArrivalHash('pa1.h=ri&o=qe&w=st&a=2026-12-18&b=2026-12-10');
  assert.equal(dates?.arriveOn, '2026-12-18');
  assert.equal(dates?.leaveOn, '');
  const impossible = decodePreArrivalHash('pa1.h=ri&o=qe&w=st&a=2026-02-31&b=nope');
  assert.equal(impossible?.arriveOn, '');
  assert.equal(impossible?.leaveOn, '');
});

test('guest text cannot carry a price, a phone number, or a secret into the brief', () => {
  const intake = fullIntake({
    guestName: 'Ada 801-555-0199 $400 door code 1234 wifi password',
    note: 'Call (801) 555-0199 about USD 80. door code is 9999. Wi-Fi password alpine.',
    wishes: ['private-chef', 'grocery-delivery', 'hot-tub', 'sauna'],
    party: { infantsToddlers: true, mainFloorMobility: true, evDrivers: true },
  });
  assert.equal(intake.guestName.includes('801'), false);
  assert.equal(intake.guestName.includes('$'), false);
  assert.equal(SECRET.test(intake.guestName), false);
  assert.equal(intake.note.includes('9999'), false);
  assert.equal(intake.note.includes('alpine'), false);
  assert.equal(SECRET.test(intake.note), false);
  const brief = formatNoraBrief(intake);
  assertBriefIsQuiet(brief, 'dirty');
  assert.equal(brief.includes('801'), false);
  assert.equal(brief.includes('1234'), false);
  assert.equal(brief.includes('9999'), false);
  assert.match(brief, /Guest: Ada/);

  const blankName = normalizePreArrival({ guestName: '$50 door code 801-555-0100', note: 'password' });
  assert.equal(blankName.guestName, '');
  assert.equal(blankName.note, '');
  assert.equal(formatNoraBrief(blankName).includes('Guest:'), false);
});

test('every house, occasion, and window stays free of prices, secrets, and booking promises', () => {
  const wishes: NoraWishId[] = ['private-chef', 'grocery-delivery', 'hot-tub', 'sauna'];
  for (const house of SCOPES) {
    for (const occasion of OCCASIONS.map((row) => row.id)) {
      for (const arrivalWindow of ARRIVAL_WINDOWS.map((row) => row.id)) {
        const brief = formatNoraBrief(
          fullIntake({
            house,
            occasion,
            arrivalWindow,
            wishes,
            party: { infantsToddlers: true, mainFloorMobility: true, evDrivers: true },
            guestName: 'Rowan',
            note: 'Window seat if one is free.',
            arriveOn: '2026-11-06',
            leaveOn: '2026-11-08',
          }),
        );
        assertBriefIsQuiet(brief, `${house} ${occasion} ${arrivalWindow}`);
        if (house === 'ranch' || house === 'lindon') assert.equal(/sauna/i.test(brief), false, house);
        if (house === 'lindon') assert.equal(/hot tub/i.test(brief), false);
        if (house !== 'river' && house !== 'together') assert.equal(/charger/i.test(brief), false, house);
      }
    }
  }
});

test('infant gear and main-floor notes stay inside the listing', () => {
  const gear = houseProfile('ranch')
    .amenityGroups.flatMap((group) => group.items)
    .filter((item) => /\bpack\b|\bhigh chair\b/i.test(item));
  assert.ok(gear.length >= 2);
  const ranch = formatNoraBrief(
    fullIntake({
      house: 'ranch',
      party: { infantsToddlers: true, mainFloorMobility: true, evDrivers: false },
    }),
  );
  for (const item of gear) assert.ok(ranch.includes(item), item);
  assert.match(ranch, /main floor|Main level/);
  assert.match(ranch, /does not describe an elevator or a step-free entrance/);
  assert.equal(/\bhas an elevator\b|\bwheelchair accessible\b/i.test(ranch), false);

  for (const house of ['river', 'lindon'] as const) {
    const brief = formatNoraBrief(
      fullIntake({
        house,
        party: { infantsToddlers: true, mainFloorMobility: true, evDrivers: false },
      }),
    );
    for (const item of gear) assert.equal(brief.includes(item), false, `${house} ${item}`);
    assert.match(brief, /does not name a pack-and-play or a high chair/);
    assert.match(brief, /does not describe an elevator/);
  }
  assert.match(
    formatNoraBrief(
      fullIntake({
        house: 'river',
        party: { infantsToddlers: false, mainFloorMobility: true, evDrivers: false },
      }),
    ),
    /main floor/i,
  );
});

test('grocery timing is a wish and quotes only a published grocery line', () => {
  const river = formatNoraBrief(fullIntake({ house: 'river', wishes: ['grocery-delivery'], occasion: 'ski-week' }));
  assert.match(river, /Nothing is ordered/);
  assert.match(river, /Stock up on groceries in Orem/);
  const ranch = formatNoraBrief(fullIntake({ house: 'ranch', wishes: ['grocery-delivery'] }));
  assert.match(ranch, /does not name a grocery service/);
  assert.equal(ranch.includes('Orem'), false);
  const both = formatNoraBrief(fullIntake({ house: 'together', wishes: ['grocery-delivery'] }));
  const lines = both.split('\n');
  assert.ok(lines.some((line) => /River House/.test(line) && /Orem/.test(line)));
  assert.ok(lines.some((line) => /Ranch House listing does not name a grocery service/.test(line)));
  assert.match(both, /Nothing is ordered/);
});

test('a wedding group keeps the published event limit and quiet hours', () => {
  for (const house of HOUSES) {
    const brief = formatNoraBrief(fullIntake({ house, occasion: 'wedding-group', wishes: [] }));
    assert.ok(brief.includes(eventHoldLine(house)), house);
    const quiet = quietHoursSentence(house);
    assert.ok(quiet.length > 0);
    assert.ok(brief.includes(quiet), house);
    assert.match(brief, /A wedding group is a note for Nora/);
    assertBriefIsQuiet(brief, house);
  }
  const together = formatNoraBrief(fullIntake({ house: 'together', occasion: 'wedding-group' }));
  assert.ok(together.includes(eventHoldLine('river')));
  assert.ok(together.includes(eventHoldLine('ranch')));
});

test('ski week mentions Sundance only from a sentence that is not the sauna line', () => {
  const river = formatNoraBrief(fullIntake({ house: 'river', occasion: 'ski-week', wishes: [] }));
  assert.match(river, /Sundance is a short drive up the canyon/);
  assert.equal(/sauna/i.test(river), false);
  assert.equal(/hot tub/i.test(river), false);
  assert.equal(/charger/i.test(river), false);

  const ranch = formatNoraBrief(fullIntake({ house: 'ranch', occasion: 'ski-week', wishes: [] }));
  assert.match(ranch, /does not place the house at a ski resort/);
  assert.equal(/Sundance/.test(ranch), false);
  assert.equal(/sauna/i.test(ranch), false);

  const lindon = formatNoraBrief(fullIntake({ house: 'lindon', occasion: 'ski-week', wishes: [] }));
  assert.match(lindon, /Provo Canyon and Sundance/);
  assert.equal(/sauna/i.test(lindon), false);
  assert.equal(/hot tub/i.test(lindon), false);
});

test('the planner does not write to a server and the studio root is marked', () => {
  const lib = readFileSync(join(process.cwd(), 'src/lib/pre-arrival-intake.ts'), 'utf8');
  const ui = readFileSync(join(process.cwd(), 'src/components/PreArrivalIntakeStudio.tsx'), 'utf8');
  assert.equal(/\bfetch\s*\(/.test(lib), false);
  assert.equal(/localStorage|sessionStorage|indexedDB/.test(lib), false);
  assert.match(ui, /data-bot="pre-arrival-intake-studio"/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /formatNoraBrief/);
  assert.match(ui, /preArrivalShareHref/);
  assert.equal(/door\s*code|password|\$\d/i.test(ui), false);
});
