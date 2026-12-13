import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { formatCents } from './platform/guest-ops.ts';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  CANDIDATE_MAX,
  CANDIDATE_MIN,
  FAMILY_CAP,
  PENDING_QUOTE_LINE,
  SPLIT_METHODS,
  addCandidate,
  addFamily,
  assessCapacity,
  bedroomPointsFor,
  blankPlan,
  castVote,
  decodeGroupPlan,
  encodeGroupPlan,
  familyLine,
  formatGroupChat,
  groupShareLink,
  removeCandidate,
  removeFamily,
  splitGroup,
  tallyGroup,
  type GroupFamily,
  type GroupPlan,
  type SplitMethod,
  type StayScope,
} from './group-consensus.ts';

const FORBIDDEN = /book now|instantly book|confirm booking|pay now|we will charge|door\s*code|password|sk_live|api[_-]?key/i;

function sample(overrides: Partial<GroupPlan> = {}): GroupPlan {
  const base: GroupPlan = {
    version: 1,
    scope: 'river',
    method: 'household',
    quoteCents: null,
    families: [
      { id: 'f-johnsons', name: 'The Johnsons', adults: 4, children: 2, tierId: 'wing' },
      { id: 'f-grandparents', name: 'Grandma & Grandpa', adults: 2, children: 0, tierId: 'king' },
      { id: 'f-cousins', name: 'The Cousins', adults: 3, children: 1, tierId: 'suite' },
    ],
    candidates: [
      { id: 'd-mlk', label: 'MLK weekend', checkIn: '2026-01-16', checkOut: '2026-01-19' },
      { id: 'd-presidents', label: 'Presidents Day', checkIn: '2026-02-13', checkOut: '2026-02-16' },
      { id: 'd-march', label: 'March ski week', checkIn: '2026-03-06', checkOut: '2026-03-09' },
    ],
    votes: [
      { familyId: 'f-johnsons', candidateId: 'd-mlk' },
      { familyId: 'f-grandparents', candidateId: 'd-mlk' },
      { familyId: 'f-cousins', candidateId: 'd-presidents' },
    ],
  };
  return {
    ...base,
    ...overrides,
    families: overrides.families ?? base.families,
    candidates: overrides.candidates ?? base.candidates,
    votes: overrides.votes ?? base.votes,
  };
}

function pennySlots(total: number, weights: number[]): number[] {
  const slots: number[] = [];
  weights.forEach((weight, index) => {
    for (let step = 0; step < weight; step += 1) slots.push(index);
  });
  const out = weights.map(() => 0);
  if (slots.length === 0 || total <= 0) return out;
  const base = Math.floor(total / slots.length);
  let extra = total - base * slots.length;
  for (const index of slots) {
    out[index] += base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra -= 1;
  }
  return out;
}

function weightsFor(method: SplitMethod, families: readonly GroupFamily[], scope: StayScope): number[] {
  if (method === 'household') return families.map(() => 1);
  if (method === 'adults') return families.map((family) => family.adults);
  return families.map((family) => bedroomPointsFor(family.tierId, scope));
}

function centsOf(plan: GroupPlan): number[] {
  return splitGroup(plan).shares.map((share) => {
    assert.equal(typeof share.cents, 'number');
    return share.cents ?? 0;
  });
}

test('roster lines name the household the way a family chat would', () => {
  assert.equal(familyLine({ name: 'The Johnsons', adults: 4, children: 2 }), 'The Johnsons — 4 adults, 2 kids');
  assert.equal(familyLine({ name: 'Grandma & Grandpa', adults: 2, children: 0 }), 'Grandma & Grandpa — 2 adults');
  assert.equal(familyLine({ name: 'Ada', adults: 1, children: 1 }), 'Ada — 1 adult, 1 kid');
  assert.equal(PENDING_QUOTE_LINE, 'Pick live dates to calculate exact per-family dollar shares.');
  assert.deepEqual(
    SPLIT_METHODS.map((method) => method.label),
    ['Equal per family', 'Weighted by adults', 'Weighted by bedrooms'],
  );
});

test('bedroom points come from published rooms and a wing outweighs a king', () => {
  const wing = bedroomPointsFor('wing', 'river');
  const suite = bedroomPointsFor('suite', 'river');
  const king = bedroomPointsFor('king', 'river');
  const bunk = bedroomPointsFor('bunk', 'river');
  assert.equal(king, 1);
  assert.equal(bunk, 1);
  assert.ok(suite > king, `suite ${suite} should outweigh a king`);
  assert.ok(wing > suite, `wing ${wing} should outweigh a suite ${suite}`);
  assert.ok(bedroomPointsFor('wing', 'ranch') > bedroomPointsFor('king', 'ranch'));
  assert.ok(bedroomPointsFor('wing', 'together') >= wing);
});

test('capacity is the published sleep count for one house or both', () => {
  const families = sample().families;
  const river = assessCapacity({ scope: 'river', families });
  assert.equal(river.ok, true);
  assert.equal(river.capacity, SLEEPS.river);
  assert.equal(river.guests, 12);
  assert.equal(river.line.includes(String(SLEEPS.river)), true);

  const lindon = assessCapacity({ scope: 'lindon', families });
  assert.equal(lindon.ok, true);
  assert.equal(lindon.guests, SLEEPS.lindon);
  assert.equal(lindon.capacity, SLEEPS.lindon);

  const oneMore = families.map((family, index) => (index === 0 ? { ...family, children: family.children + 1 } : family));
  const overLindon = assessCapacity({ scope: 'lindon', families: oneMore });
  assert.equal(overLindon.ok, false);
  assert.match(overLindon.reason ?? '', new RegExp(String(SLEEPS.lindon)));

  const fullRiver = assessCapacity({
    scope: 'river',
    families: [{ id: 'f-full', name: 'Full river', adults: SLEEPS.river, children: 0, tierId: 'king' }],
  });
  assert.equal(fullRiver.ok, true);
  const overRiver = assessCapacity({
    scope: 'river',
    families: [{ id: 'f-full', name: 'Over river', adults: SLEEPS.river, children: 1, tierId: 'king' }],
  });
  assert.equal(overRiver.ok, false);
  assert.match(overRiver.reason ?? '', new RegExp(String(SLEEPS.river)));

  const together = assessCapacity({
    scope: 'together',
    families: [{ id: 'f-full', name: 'Both houses', adults: SLEEPS_TOGETHER, children: 0, tierId: 'king' }],
  });
  assert.equal(together.ok, true);
  assert.equal(together.capacity, SLEEPS_TOGETHER);
  assert.equal(together.guests, SLEEPS_TOGETHER);
  const overTogether = assessCapacity({
    scope: 'together',
    families: [{ id: 'f-full', name: 'Both houses', adults: SLEEPS_TOGETHER, children: 1, tierId: 'king' }],
  });
  assert.equal(overTogether.ok, false);
  assert.match(overTogether.reason ?? '', new RegExp(String(SLEEPS_TOGETHER)));

  const noAdult = assessCapacity({
    scope: 'ranch',
    families: [{ id: 'f-kids', name: 'The kids', adults: 0, children: 3, tierId: 'bunk' }],
  });
  assert.equal(noAdult.ok, false);
  assert.match(noAdult.reason ?? '', /adult/i);
  assert.doesNotMatch(noAdult.reasons.join(' '), FORBIDDEN);
});

test('every split method reconciles to the exact quote, and only then shows dollars', () => {
  const totals = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 99, 100, 101, 102, 999, 1000, 10007, 123456, 250000];
  const methods: SplitMethod[] = ['household', 'adults', 'bedrooms'];
  for (const method of methods) {
    const weights = weightsFor(method, sample().families, 'river');
    for (const quoteCents of totals) {
      const result = splitGroup({ ...sample(), method, quoteCents });
      const cents = result.shares.map((share) => share.cents ?? 0);
      assert.deepEqual(cents, pennySlots(quoteCents, weights), `${method} ${quoteCents}`);
      assert.equal(cents.reduce((sum, value) => sum + value, 0), quoteCents);
      assert.equal(result.balanced, true);
      assert.equal(result.quoteCents, quoteCents);
      assert.notEqual(result.line, PENDING_QUOTE_LINE);
      for (const share of result.shares) {
        assert.equal(share.moneyLabel, formatCents((share.cents ?? 0) / 100));
        assert.ok((share.cents ?? 0) >= 0);
      }
    }
  }

  const even = splitGroup({ ...sample(), method: 'household', quoteCents: 100 });
  assert.deepEqual(even.shares.map((share) => share.cents), [34, 33, 33]);
  const adults = splitGroup({ ...sample(), method: 'adults', quoteCents: 900 });
  assert.deepEqual(adults.shares.map((share) => share.cents), [400, 200, 300]);
  const withKids = splitGroup({
    ...sample(),
    method: 'adults',
    quoteCents: 900,
    families: sample().families.map((family, index) => (index === 0 ? { ...family, children: 9 } : family)),
  });
  assert.deepEqual(withKids.shares.map((share) => share.cents), adults.shares.map((share) => share.cents));

  const quoted = {
    household: centsOf({ ...sample(), method: 'household', quoteCents: 10000 }),
    adults: centsOf({ ...sample(), method: 'adults', quoteCents: 10000 }),
    bedrooms: centsOf({ ...sample(), method: 'bedrooms', quoteCents: 10000 }),
  };
  assert.notDeepEqual(quoted.household, quoted.adults);
  assert.notDeepEqual(quoted.household, quoted.bedrooms);
  assert.notDeepEqual(quoted.adults, quoted.bedrooms);
  assert.ok((quoted.bedrooms[0] ?? 0) > (quoted.bedrooms[2] ?? 0));
  assert.ok((quoted.bedrooms[2] ?? 0) > (quoted.bedrooms[1] ?? 0));
});

test('without a live quote the split is percents and bedroom points, never dollars', () => {
  for (const quoteCents of [null, undefined, 0, -5, 10.5, 50_000_001]) {
    const result = splitGroup({ ...sample(), method: 'bedrooms', quoteCents: quoteCents as number | null });
    assert.equal(result.quoteCents, null);
    assert.equal(result.totalLabel, null);
    assert.equal(result.line, PENDING_QUOTE_LINE);
    assert.equal(result.balanced, true);
    const bps = result.shares.map((share) => share.shareBps);
    assert.equal(bps.reduce((sum, value) => sum + value, 0), 10000);
    for (const share of result.shares) {
      assert.equal(share.cents, null);
      assert.equal(share.moneyLabel, null);
    }
  }
  const equal = splitGroup({ ...sample(), method: 'household' });
  const bps = equal.shares.map((share) => share.shareBps);
  assert.ok(Math.max(...bps) - Math.min(...bps) <= 1);
});

test('the poll crowns one weekend and breaks ties by adults, not by kids', () => {
  const poll = tallyGroup(sample());
  assert.equal(poll.winner?.id, 'd-mlk');
  assert.equal(poll.winner?.familyVotes, 2);
  assert.equal(poll.tied, false);
  assert.deepEqual(poll.waiting, []);

  const waiting = tallyGroup(sample({ votes: [{ familyId: 'f-johnsons', candidateId: 'd-mlk' }] }));
  assert.deepEqual(waiting.waiting, ['Grandma & Grandpa', 'The Cousins']);

  const kidHeavyLater = sample({
    families: [
      { id: 'f-a', name: 'Alpha', adults: 2, children: 6, tierId: 'king' },
      { id: 'f-b', name: 'Beta', adults: 2, children: 0, tierId: 'king' },
    ],
    votes: [
      { familyId: 'f-a', candidateId: 'd-presidents' },
      { familyId: 'f-b', candidateId: 'd-mlk' },
    ],
  });
  const tied = tallyGroup(kidHeavyLater);
  assert.equal(tied.tied, true);
  assert.equal(tied.winner?.id, 'd-mlk');

  const adultBreak = tallyGroup(
    sample({
      families: [
        { id: 'f-a', name: 'Alpha', adults: 2, children: 0, tierId: 'king' },
        { id: 'f-b', name: 'Beta', adults: 5, children: 0, tierId: 'king' },
      ],
      votes: [
        { familyId: 'f-a', candidateId: 'd-mlk' },
        { familyId: 'f-b', candidateId: 'd-presidents' },
      ],
    }),
  );
  assert.equal(adultBreak.tied, false);
  assert.equal(adultBreak.winner?.id, 'd-presidents');

  const quiet = tallyGroup(sample({ votes: [] }));
  assert.equal(quiet.winner, null);
  assert.equal(quiet.tied, false);
});

test('the hash round-trips the plan and stays URL-safe', () => {
  const encoded = encodeGroupPlan(sample());
  assert.ok(encoded);
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeGroupPlan(encoded), sample());
  assert.deepEqual(decodeGroupPlan(`#group=${encoded}`), sample());
  assert.deepEqual(decodeGroupPlan(`https://utahmountainluxury.com/houses/river/#group=${encoded}`), sample());
  const link = groupShareLink(sample(), 'https://utahmountainluxury.com/houses/river/');
  assert.ok(link?.includes('#group='));
  assert.deepEqual(decodeGroupPlan(link), sample());

  const quoted = sample({ method: 'adults', quoteCents: 123456 });
  assert.deepEqual(decodeGroupPlan(encodeGroupPlan(quoted)), quoted);
  assert.equal(centsOf(quoted).reduce((sum, value) => sum + value, 0), 123456);

  const stale = sample({
    votes: [
      { familyId: 'missing', candidateId: 'd-mlk' },
      { familyId: 'f-johnsons', candidateId: 'd-presidents' },
      { familyId: 'f-johnsons', candidateId: 'd-mlk' },
      { familyId: 'f-grandparents', candidateId: 'd-mlk' },
      { familyId: 'f-cousins', candidateId: 'd-presidents' },
    ],
  });
  assert.deepEqual(decodeGroupPlan(encodeGroupPlan(stale))?.votes, sample().votes);

  assert.equal(encodeGroupPlan(blankPlan('river')), null);
  assert.equal(encodeGroupPlan(sample({ quoteCents: 10.5 })), null);
  assert.equal(
    encodeGroupPlan(
      sample({
        candidates: [
          { id: 'd-bad', label: 'Nope', checkIn: '2026-02-31', checkOut: '2026-03-02' },
          { id: 'd-ok', label: 'Ok', checkIn: '2026-03-06', checkOut: '2026-03-09' },
        ],
      }),
    ),
    null,
  );
  assert.equal(
    encodeGroupPlan(
      sample({
        candidates: [
          { id: 'd-back', label: 'Backwards', checkIn: '2026-03-09', checkOut: '2026-03-06' },
          { id: 'd-ok', label: 'Ok', checkIn: '2026-01-16', checkOut: '2026-01-19' },
        ],
      }),
    ),
    null,
  );
  assert.equal(decodeGroupPlan(null), null);
  assert.equal(decodeGroupPlan(''), null);
  assert.equal(decodeGroupPlan('#/river'), null);
  assert.equal(decodeGroupPlan('#group=aaaa'), null);
});

test('the roster builder keeps the family cap and drops votes with the family', () => {
  let full = sample();
  while (full.families.length < FAMILY_CAP) {
    full = addFamily(full, { name: `House ${full.families.length}`, adults: 1, children: 0, tierId: 'king' });
  }
  assert.equal(full.families.length, FAMILY_CAP);
  assert.equal(addFamily(full, { name: 'Overflow', adults: 1, children: 0 }).families.length, FAMILY_CAP);

  const dropped = removeFamily(sample(), 'f-johnsons');
  assert.equal(dropped.families.some((family) => family.id === 'f-johnsons'), false);
  assert.equal(dropped.votes.some((vote) => vote.familyId === 'f-johnsons'), false);

  let slim = dropped;
  while (slim.families.length > 1) slim = removeFamily(slim, slim.families[0]!.id);
  assert.equal(slim.families.length, 1);
  assert.equal(removeFamily(slim, slim.families[0]!.id), slim);

  let dates = sample();
  dates = addCandidate(dates, { label: 'Fourth', checkIn: '2026-04-03', checkOut: '2026-04-06' });
  assert.equal(dates.candidates.length, CANDIDATE_MAX);
  assert.equal(addCandidate(dates).candidates.length, CANDIDATE_MAX);
  while (dates.candidates.length > CANDIDATE_MIN) dates = removeCandidate(dates, dates.candidates.at(-1)!.id);
  assert.equal(dates.candidates.length, CANDIDATE_MIN);
  assert.equal(removeCandidate(dates, dates.candidates[0]!.id), dates);

  const voted = castVote(sample(), { familyId: 'f-johnsons', candidateId: 'd-march', tierId: 'suite' });
  assert.equal(voted.votes.filter((vote) => vote.familyId === 'f-johnsons').length, 1);
  assert.equal(voted.votes.find((vote) => vote.familyId === 'f-johnsons')?.candidateId, 'd-march');
  assert.equal(voted.families.find((family) => family.id === 'f-johnsons')?.tierId, 'suite');
});

test('the text message is ready to paste and stays quiet until a quote exists', () => {
  const plain = formatGroupChat(sample());
  assert.match(plain, /The Johnsons — 4 adults, 2 kids/);
  assert.match(plain, /Grandma & Grandpa — 2 adults/);
  assert.match(plain, /The Cousins — 3 adults, 1 kid/);
  assert.match(plain, /Winning weekend: MLK weekend, 2026-01-16 to 2026-01-19/);
  assert.match(plain, /Split: Equal per family/);
  assert.equal(plain.includes(PENDING_QUOTE_LINE), true);
  assert.match(plain, /This note does not hold the dates/);
  assert.equal(plain.includes(String(SLEEPS.river)), true);
  assert.doesNotMatch(plain, /\$\d/);
  assert.doesNotMatch(plain, FORBIDDEN);

  const priced = sample({ method: 'adults', quoteCents: 900 });
  const note = formatGroupChat(priced, 'https://utahmountainluxury.com/houses/river/#group=abc');
  assert.equal(note.includes(PENDING_QUOTE_LINE), false);
  assert.match(note, /https:\/\/utahmountainluxury\.com\/houses\/river\/#group=abc/);
  for (const share of splitGroup(priced).shares) {
    assert.ok(share.moneyLabel);
    assert.equal(note.includes(share.moneyLabel), true);
  }
  assert.doesNotMatch(note, FORBIDDEN);

  const leaked = formatGroupChat(
    sample({
      families: [
        { id: 'f-a', name: 'Call 555-010-0199 The $400 Club', adults: 2, children: 0, tierId: 'king' },
        { id: 'f-b', name: 'Grandma & Grandpa', adults: 2, children: 0, tierId: 'king' },
      ],
    }),
  );
  assert.doesNotMatch(leaked, /555-010-0199/);
  assert.doesNotMatch(leaked, /\$\d/);

  const draft = formatGroupChat(blankPlan('together'));
  assert.equal(draft.includes(PENDING_QUOTE_LINE), true);
  assert.equal(draft.includes(String(SLEEPS_TOGETHER)), true);
  assert.doesNotMatch(draft, /\$\d/);
  assert.doesNotMatch(draft, FORBIDDEN);
});

test('the studio source has no prices, booking calls, secrets, or a second sleep count', () => {
  const lib = readFileSync(join(process.cwd(), 'src/lib/group-consensus.ts'), 'utf8');
  const ui = readFileSync(join(process.cwd(), 'src/components/GroupVotePlanner.tsx'), 'utf8');
  const both = `${lib}\n${ui}`;
  assert.match(lib, /from '\.\/house-stay'/);
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /SLEEPS\[scope\]/);
  assert.match(lib, /partyFits/);
  assert.match(lib, /splitPay\(/);
  assert.match(lib, /quote === null \? null : quoteShares/);
  assert.match(lib, /encodeGroupPlan/);
  assert.match(lib, /decodeGroupPlan/);
  assert.match(lib, /PENDING_QUOTE_LINE/);
  assert.match(ui, /onSelectWinningDates/);
  assert.match(ui, /Load winning dates into hold request/);
  assert.match(ui, /data-bot="group-vote-planner"/);
  assert.match(ui, /data-themes="alpine-pine fresh-snow"/);
  assert.match(ui, /Alpine Pine/);
  assert.match(ui, /Fresh Snow/);
  assert.match(ui, /html\[data-theme="snow"\]/);
  assert.match(ui, /prefers-reduced-motion:\s*reduce/);
  assert.match(ui, /motion-reduce:transition-none/);
  assert.match(ui, /var\(--uml-ink\)/);
  assert.match(ui, /var\(--uml-card\)/);
  assert.match(ui, /var\(--uml-gold\)/);
  assert.match(ui, /SLEEPS_TOGETHER/);
  assert.match(ui, /SLEEPS\[scope\]/);
  assert.match(ui, /SPLIT_METHODS\.map/);
  assert.match(ui, /data-bot="group-consensus-chart"/);
  assert.match(ui, /data-bot="group-copy-link"/);
  assert.match(ui, /data-bot="group-copy-text"/);
  assert.match(ui, /data-bot="group-load-winning"/);
  assert.doesNotMatch(both, FORBIDDEN);
  assert.doesNotMatch(both, /\$\s?\d/);
  assert.doesNotMatch(both, /sleeps\s+\d+/i);
  assert.doesNotMatch(lib, /Book now|Instantly book|Confirm booking|pay now|we will charge/i);
  assert.doesNotMatch(ui, /Book now|Instantly book|Confirm booking|pay now|we will charge/i);

  const banned = [SLEEPS.river, SLEEPS.ranch, SLEEPS.lindon, SLEEPS_TOGETHER];
  const hits: string[] = [];
  for (const [name, source] of [
    ['lib', lib],
    ['ui', ui],
  ] as const) {
    const lines = source.split(/\r?\n/);
    for (const value of banned) {
      const pattern = new RegExp(`(?<![A-Za-z0-9_])${value}(?![A-Za-z0-9_])`);
      lines.forEach((line, index) => {
        if (pattern.test(line)) hits.push(`${name} ${value} on line ${index + 1}: ${line.trim()}`);
      });
    }
  }
  assert.deepEqual(hits, []);
});
