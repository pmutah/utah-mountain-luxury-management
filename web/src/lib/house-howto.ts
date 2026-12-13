import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { houseCheckout, houseStay } from './house-stay';
import type { HouseId } from './market/types';

/**
 * Guest quick-start cards for the amenities each house already publishes.
 *
 * Copy is taken from the house catalog, the guest stay guide (`house-stay`), and the
 * house rules. A house that does not list a sauna, a hot tub, or an EV charger does
 * not grow one here. River recreation-wing and garage-suite stays still see the
 * outdoor amenities, labeled as shared grounds rather than as part of that wing.
 *
 * Entry details, network passwords, phone numbers, and prices stay off the cards.
 * Guests are pointed at the live unlocked stay card inside `/stay/:token/`.
 */

export const HOW_TO_WINGS = ['whole', 'main', 'rec', 'garage'] as const;
export type HowToWing = (typeof HOW_TO_WINGS)[number];

export const HOW_TO_CATEGORIES = ['soak', 'power', 'play', 'care', 'outdoors', 'comfort'] as const;
export type HowToCategory = (typeof HOW_TO_CATEGORIES)[number];

export const HOW_TO_CATEGORY_LABEL: Record<HowToCategory, string> = {
  soak: 'Soak',
  power: 'Power',
  play: 'Play',
  care: 'House care',
  outdoors: 'Outdoors',
  comfort: 'Comfort',
};

export const STAY_CARD_PATH = '/stay/:token/';

export type HowToGrounds = 'house' | 'shared' | 'wing';

export type HowToCard = {
  id: string;
  house: HouseId;
  wing: HowToWing | null;
  category: HowToCategory;
  title: string;
  summary: string;
  steps: readonly string[];
  etiquette: string;
  grounds: HowToGrounds;
  /** Exact catalog item, stay-guide line, or house rule this card is allowed to use. */
  published: string;
  /** Exact published lines that also appear in the card text. */
  cited: readonly string[];
  /** Wing caveat included in the Nora note. Empty when the house has no wings. */
  scopeNote: string;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const WING_NAME: Record<HowToWing, string> = {
  whole: 'Whole house',
  main: 'Main lodge',
  rec: 'Recreation wing',
  garage: 'Garage suite',
};

const SECRET = /door\s*code|wi-?fi|password/i;
const PHONE = /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/;

const OUTSIDE_SCOPE =
  'If your stay is the recreation wing or the garage suite, this is shared grounds and not private to that wing.';

const GAME_GARAGE_SCOPE =
  'On a recreation-wing stay the heated game garage is shared grounds, not inside the recreation wing. On a garage-suite stay the barrel sauna, the hot tub, and the Three EV chargers remain shared grounds outside the suite.';

const SEPTIC_SCOPE =
  'A recreation-wing or garage-suite stay follows this same septic and water-use note. It is the mountain house system, not a private utility for one wing.';

const STAY_POINTER = `Entry and network details stay on your live unlocked stay card inside ${STAY_CARD_PATH}`;

export function isHowToPublic(text: string): boolean {
  const line = text.trim();
  if (!line || line.includes('$') || SECRET.test(line) || PHONE.test(line)) return false;
  return true;
}

export function resolveHowToWing(house: HouseId, wing?: string | null): HowToWing | null {
  if (house !== 'river') return null;
  if (wing === 'whole' || wing === 'main' || wing === 'rec' || wing === 'garage') return wing;
  return 'whole';
}

export function howToPlaceName(house: HouseId, wing?: string | null): string {
  const name = HOUSE_NAME[house] ?? 'This house';
  const resolved = resolveHowToWing(house, wing);
  if (!resolved || resolved === 'whole') return name;
  return `${name} · ${WING_NAME[resolved]}`;
}

export function howToCategories(cards: readonly HowToCard[]): HowToCategory[] {
  const present = new Set(cards.map((card) => card.category));
  return HOW_TO_CATEGORIES.filter((category) => present.has(category));
}

function knownHouse(house: HouseId): HouseId | null {
  if (house === 'river' || house === 'ranch' || house === 'lindon') return house;
  return null;
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function amenityItem(house: HouseId, pattern: RegExp): string | null {
  const item = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((row) => pattern.test(row));
  const name = item?.trim() ?? '';
  return name && isHowToPublic(name) ? name : null;
}

function highlightLine(house: HouseId, pattern: RegExp): string | null {
  const found = houseProfile(house).highlights.find((item) => pattern.test(`${item.title} ${item.detail}`));
  if (!found) return null;
  const line = `${found.title}. ${found.detail}`.trim();
  return isHowToPublic(line) ? line : null;
}

function storySentence(house: HouseId, pattern: RegExp): string | null {
  for (const paragraph of houseProfile(house).story) {
    for (const sentence of sentences(paragraph)) {
      if (pattern.test(sentence) && isHowToPublic(sentence)) return sentence;
    }
  }
  return null;
}

function ruleText(house: HouseId, id: string): string | null {
  const text = houseRules(house).find((rule) => rule.id === id)?.text.trim() ?? '';
  return text && isHowToPublic(text) ? text : null;
}

function stayNote(house: HouseId, title: string): string | null {
  const body = houseStay(house).notes.find((note) => note.title === title)?.body.trim() ?? '';
  return body && isHowToPublic(body) ? body : null;
}

function checkoutLine(house: HouseId, pattern: RegExp): string | null {
  const line = houseCheckout(house).find((step) => pattern.test(step))?.trim() ?? '';
  return line && isHowToPublic(line) ? line : null;
}

function quietLine(house: HouseId): string | null {
  const line = quietHoursSentence(house).trim();
  return line && isHowToPublic(line) ? line : null;
}

function listed(line: string): string {
  return `Listed: ${line}`;
}

function outsideIntro(
  wing: HowToWing,
  subject: string,
  verb: 'is' | 'are' = 'is',
): { line: string; grounds: HowToGrounds } {
  const pronoun = verb === 'are' ? 'They are' : 'It is';
  if (wing === 'rec') {
    return {
      grounds: 'shared',
      line: `Shared grounds: ${subject} ${verb} outside on the River House grounds. ${pronoun} not private to the recreation wing.`,
    };
  }
  if (wing === 'garage') {
    return {
      grounds: 'shared',
      line: `Shared grounds: ${subject} ${verb} outside on the River House grounds. ${pronoun} not private to the garage suite.`,
    };
  }
  if (wing === 'main') {
    return {
      grounds: 'house',
      line: `${subject} ${verb} outside on the River House grounds, not inside the main lodge.`,
    };
  }
  return { grounds: 'house', line: `${subject} ${verb} outside on the River House grounds.` };
}

function finish(card: HowToCard): HowToCard | null {
  const steps = card.steps.map((step) => step.trim()).filter(isHowToPublic);
  const cited = card.cited.map((line) => line.trim()).filter(isHowToPublic);
  if (!isHowToPublic(card.published) || !cited.includes(card.published)) return null;
  if (!isHowToPublic(card.summary) || !isHowToPublic(card.etiquette) || steps.length === 0) return null;
  if (card.scopeNote && !isHowToPublic(card.scopeNote)) return null;
  const shown = [card.summary, card.etiquette, ...steps].join('\n');
  if (!cited.every((line) => shown.includes(line))) return null;
  return { ...card, steps, cited };
}

function riverCards(wing: HowToWing): HowToCard[] {
  const cards: HowToCard[] = [];
  const sauna = amenityItem('river', /\bbarrel sauna\b/i);
  const tub = amenityItem('river', /\bhot tub\b/i);
  const ev = amenityItem('river', /\bEV chargers?\b/i);
  const garage = amenityItem('river', /\bgame garage\b/i);
  const soakHighlight = highlightLine('river', /barrel sauna/i);
  const garageHighlight = highlightLine('river', /game garage/i);
  const septicRule = ruleText('river', 'septic') ?? stayNote('river', 'Septic');
  const quiet = quietLine('river');

  if (sauna) {
    const intro = outsideIntro(wing, 'The barrel sauna');
    const cited = [sauna, soakHighlight, quiet].filter((line): line is string => Boolean(line));
    const card = finish({
      id: 'barrel-sauna',
      house: 'river',
      wing,
      category: 'soak',
      title: 'Barrel sauna warm-up',
      summary: intro.line,
      grounds: intro.grounds,
      published: sauna,
      cited,
      scopeNote: OUTSIDE_SCOPE,
      etiquette: quiet
        ? `${quiet} Keep the door closed while it warms, sit on a towel, and keep voices down on the grounds.`
        : 'Keep the door closed while it warms, sit on a towel, and keep voices down on the grounds.',
      steps: [
        intro.line,
        listed(sauna),
        soakHighlight ? `The listing says: ${soakHighlight}` : '',
        'Give the barrel sauna time to warm before anyone sits, and keep the door closed while it heats.',
        'Sit on a towel. Step out while you still feel well, and cool down before another round.',
        'Drink water before you go in.',
        quiet ? `Etiquette: ${quiet}` : '',
        'When you are done, turn the barrel sauna off so it is not left heating.',
        'If it will not warm, copy a Nora help note. Do not prop the heater or leave it running with nobody watching.',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  if (tub) {
    const intro = outsideIntro(wing, 'The hot tub');
    const cited = [tub, soakHighlight].filter((line): line is string => Boolean(line));
    const card = finish({
      id: 'hot-tub',
      house: 'river',
      wing,
      category: 'soak',
      title: 'Hot tub lid and temperature',
      summary: intro.line,
      grounds: intro.grounds,
      published: tub,
      cited,
      scopeNote: OUTSIDE_SCOPE,
      etiquette: 'Keep the lid on when nobody is in the water, and leave the temperature where the house set it.',
      steps: [
        intro.line,
        listed(tub),
        soakHighlight ? `The listing says: ${soakHighlight}` : '',
        'Keep the lid on whenever nobody is in the water so the tub holds its heat.',
        'Leave the temperature where the house set it. If the water will not warm, copy a Nora help note instead of turning the control up.',
        'Drink water before a long soak, and step out if you feel lightheaded.',
        'When the group is finished, put the lid back on.',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  if (ev) {
    const intro = outsideIntro(wing, 'The EV chargers', 'are');
    const card = finish({
      id: 'ev-chargers',
      house: 'river',
      wing,
      category: 'power',
      title: 'EV charger sharing',
      summary: `${intro.line} Share the stalls.`,
      grounds: intro.grounds,
      published: ev,
      cited: [ev],
      scopeNote: OUTSIDE_SCOPE,
      etiquette: 'Share the stalls. Plug in, charge, and move when you are done so the next vehicle can pull in.',
      steps: [
        intro.line,
        listed(ev),
        'The stalls are for sharing. Plug in, charge, and move your vehicle when the charge is done.',
        'Leave a stall clear when you are not charging. Do not block one overnight if another vehicle is waiting.',
        'If a stall will not start, unplug and copy a Nora help note. Do not force the connector.',
        STAY_POINTER,
      ],
    });
    if (card) cards.push(card);
  }

  if (garage) {
    const intro = gameGarageIntro(wing);
    const cited = [garage, garageHighlight].filter((line): line is string => Boolean(line));
    const card = finish({
      id: 'game-garage',
      house: 'river',
      wing,
      category: 'play',
      title: 'Heated game garage',
      summary: intro.line,
      grounds: intro.grounds,
      published: garage,
      cited,
      scopeNote: GAME_GARAGE_SCOPE,
      etiquette: 'Put games and river gear back when your group is done, and leave the heat where the house set it.',
      steps: [
        intro.line,
        listed(garage),
        garageHighlight ? `The listing says: ${garageHighlight}` : '',
        'When your group is done, put the games and the river gear back where you found them.',
        'Turn the lights off when you leave the space, and leave the heat where the house set it.',
        'If a game or the heat will not run, copy a Nora help note.',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  if (septicRule) {
    const intro = septicIntro(wing);
    const card = finish({
      id: 'septic',
      house: 'river',
      wing,
      category: 'care',
      title: 'Septic and water use',
      summary: intro.line,
      grounds: intro.grounds,
      published: septicRule,
      cited: [septicRule],
      scopeNote: SEPTIC_SCOPE,
      etiquette: 'Only toilet paper goes in the toilets. No wipes, even flushable ones.',
      steps: [
        intro.line,
        septicRule,
        'Water use: this is a mountain house on septic, so stagger long showers and laundry instead of running every tap at once.',
        STAY_POINTER,
      ],
    });
    if (card) cards.push(card);
  }

  return cards;
}

function gameGarageIntro(wing: HowToWing): { line: string; grounds: HowToGrounds } {
  if (wing === 'garage') {
    return {
      grounds: 'wing',
      line: 'The heated game garage is the garage side under the garage suite. Shared grounds outside this suite still hold the barrel sauna, the hot tub, and the Three EV chargers.',
    };
  }
  if (wing === 'rec') {
    return {
      grounds: 'shared',
      line: 'Shared grounds: the heated game garage is the garage side of the River House, not inside the recreation wing.',
    };
  }
  if (wing === 'main') {
    return {
      grounds: 'house',
      line: 'The heated game garage is the garage side of the River House, not inside the main lodge.',
    };
  }
  return { grounds: 'house', line: 'The heated game garage belongs to the whole River House.' };
}

function septicIntro(wing: HowToWing): { line: string; grounds: HowToGrounds } {
  if (wing === 'rec') {
    return {
      grounds: 'shared',
      line: 'The septic serves the whole River House, including the recreation wing. It is not a private system for this wing.',
    };
  }
  if (wing === 'garage') {
    return {
      grounds: 'shared',
      line: 'The septic serves the whole River House, including the garage suite. It is not a private system for this wing.',
    };
  }
  if (wing === 'main') {
    return {
      grounds: 'house',
      line: 'The septic serves the whole River House, including the main lodge.',
    };
  }
  return { grounds: 'house', line: 'The septic serves the whole River House.' };
}

function ranchCards(): HowToCard[] {
  const cards: HowToCard[] = [];
  const tub = amenityItem('ranch', /\bhot tub\b/i);
  const fire = amenityItem('ranch', /\bgas fire pit\b/i);
  const gameTitle = houseProfile('ranch').highlights.find((item) => /game room/i.test(item.title))?.title ?? null;
  const gameDetail = houseProfile('ranch').highlights.find((item) => /game room/i.test(item.title))?.detail ?? null;
  const pack = amenityItem('ranch', /pack\s*['’]?\s*n\s*play/i);
  const chair = amenityItem('ranch', /\bhigh chair\b/i);
  const tubRule = ruleText('ranch', 'tub');
  const stayRule = ruleText('ranch', 'stay');
  const cover = checkoutLine('ranch', /hot tub cover/i);
  const pergola = highlightLine('ranch', /pergola|hot tub/i);
  const outside = storySentence('ranch', /gas fire pit/i);
  const lower = storySentence('ranch', /lower level/i);
  const hearth = storySentence('ranch', /brick fireplace/i);
  const quiet = quietLine('ranch');

  if (tub) {
    const cited = [tub, pergola, tubRule, cover].filter((line): line is string => Boolean(line));
    const card = finish({
      id: 'pergola-hot-tub',
      house: 'ranch',
      wing: null,
      category: 'soak',
      title: 'Pergola hot tub',
      summary: 'Hot tub care under the pergola. Keep the cover on when nobody is in the water.',
      grounds: 'house',
      published: tub,
      cited,
      scopeNote: '',
      etiquette: 'Cover on when it is not in use. No glass in or near the tub. Kids with an adult only.',
      steps: [
        listed(tub),
        pergola ? `The listing says: ${pergola}` : '',
        tubRule ?? '',
        'Leave the temperature where the house set it. If the water will not warm, copy a Nora help note instead of turning the control up.',
        cover ?? '',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  if (fire) {
    const cited = [fire, outside, stayRule, quiet].filter((line): line is string => Boolean(line));
    const card = finish({
      id: 'gas-fire-pit',
      house: 'ranch',
      wing: null,
      category: 'outdoors',
      title: 'Gas fire pit shutoff',
      summary: 'Shut the gas fire pit off when you leave the chairs, and keep the quiet hours.',
      grounds: 'house',
      published: fire,
      cited,
      scopeNote: '',
      etiquette: quiet
        ? `${quiet} Shut the flame off completely before those hours, or keep voices at a murmur if you are still outside.`
        : 'Shut the flame off completely when you leave the chairs.',
      steps: [
        listed(fire),
        outside ?? '',
        'Stay with the flame while it is lit.',
        'Shut the gas fire pit off completely when you leave the chairs, so no flame stays burning.',
        stayRule ?? '',
        quiet && stayRule && !stayRule.includes(quiet) ? quiet : '',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  if (gameTitle && isHowToPublic(gameTitle)) {
    const detail = gameDetail && isHowToPublic(gameDetail) ? gameDetail : null;
    const pool = amenityItem('ranch', /\bpool table\b/i);
    const arcade = amenityItem('ranch', /\barcade\b/i);
    const theater = amenityItem('ranch', /\btheater seating\b/i);
    const cited = [gameTitle, detail, lower, pool, arcade, theater].filter((line): line is string => Boolean(line));
    const card = finish({
      id: 'game-room',
      house: 'ranch',
      wing: null,
      category: 'play',
      title: 'Game room reset',
      summary: 'Reset the downstairs game room before you turn in.',
      grounds: 'house',
      published: gameTitle,
      cited,
      scopeNote: '',
      etiquette: 'Rack the pool balls, turn the arcade off, and leave the theater and the bar tidy.',
      steps: [
        listed(gameTitle),
        detail ? `The listing says: ${detail}` : '',
        lower ?? '',
        pool ? listed(pool) : '',
        arcade ? listed(arcade) : '',
        theater ? listed(theater) : '',
        'Reset: rack the pool balls, turn the arcade off, and leave the theater seating and the bar tidy.',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  if (pack || chair) {
    const cited = [pack, chair, hearth].filter((line): line is string => Boolean(line));
    const names = [pack, chair].filter((line): line is string => Boolean(line)).join(' and a ');
    const card = finish({
      id: 'family-gear',
      house: 'ranch',
      wing: null,
      category: 'play',
      title: pack && chair ? `${pack} and ${chair}` : (pack ?? chair ?? 'Family gear'),
      summary: `Family gear at the house: ${names}.`,
      grounds: 'house',
      published: pack ?? chair ?? names,
      cited,
      scopeNote: '',
      etiquette: 'Set them up on a clear floor, fasten the chair, and put both back where you found them.',
      steps: [
        pack ? listed(pack) : '',
        chair ? listed(chair) : '',
        hearth ?? '',
        pack ? `Set the ${pack} on a flat floor, clear of the brick fireplace.` : '',
        chair ? `Use the ${chair} at the dining table, and fasten it before a child sits.` : '',
        'Fold both and put them back where you found them.',
        'If a latch or a strap will not close, copy a Nora help note. Do not force it.',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  return cards;
}

function lindonCards(): HowToCard[] {
  const cards: HowToCard[] = [];
  const fireplace = amenityItem('lindon', /\bstone fireplace\b/i);
  const lounge = storySentence('lindon', /\bstone fireplace\b/i);
  const grill = amenityItem('lindon', /\bbarbecue grill\b/i);
  const yard = amenityItem('lindon', /\bfenced yard\b/i);
  const air = amenityItem('lindon', /\bair conditioning\b/i);
  const stayRule = ruleText('lindon', 'stay');
  const lights = checkoutLine('lindon', /fireplace/i);
  const quiet = quietLine('lindon');

  if (fireplace) {
    const cited = [fireplace, lounge, lights].filter((line): line is string => Boolean(line));
    const card = finish({
      id: 'stone-fireplace',
      house: 'lindon',
      wing: null,
      category: 'comfort',
      title: 'Stone fireplace lounge',
      summary: 'Stone fireplace care in the living room. Turn it off when you leave the room.',
      grounds: 'house',
      published: fireplace,
      cited,
      scopeNote: '',
      etiquette: 'Keep the hearth clear, and turn the fireplace off when you leave the lounge.',
      steps: [
        listed(fireplace),
        lounge ?? '',
        'Keep the hearth clear so the lounge stays open.',
        'Turn the fireplace off when you leave the room.',
        lights ?? '',
        'If it will not light or will not shut off, copy a Nora help note and leave the control alone.',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  if (grill || yard) {
    const cited = [grill, yard, quiet].filter((line): line is string => Boolean(line));
    const published = grill ?? yard;
    if (published) {
      const card = finish({
        id: 'grill-yard',
        house: 'lindon',
        wing: null,
        category: 'outdoors',
        title: 'Backyard grill and fenced yard',
        summary: 'The backyard grill and the fenced yard. Stay with the flame, then close the gate.',
        grounds: 'house',
        published,
        cited,
        scopeNote: '',
        etiquette: quiet
          ? `${quiet} Stay with the grill while it is lit, shut it off when the food is done, and close the gate.`
          : 'Stay with the grill while it is lit, shut it off when the food is done, and close the gate.',
        steps: [
          grill ? listed(grill) : '',
          yard ? listed(yard) : '',
          grill ? 'Stay with the barbecue grill while it is lit.' : '',
          grill ? 'Shut the barbecue grill off and close the lid when the cooking is done.' : '',
          yard ? 'The yard is fenced. Close the gate when you come and go.' : '',
          quiet ?? '',
          grill ? 'If the grill will not light, copy a Nora help note. Do not keep retrying a control that will not catch.' : '',
          STAY_POINTER,
        ].filter(Boolean),
      });
      if (card) cards.push(card);
    }
  }

  if (air && stayRule) {
    const cited = [air, stayRule, quiet].filter((line): line is string => Boolean(line));
    const card = finish({
      id: 'quiet-air',
      house: 'lindon',
      wing: null,
      category: 'comfort',
      title: 'Quiet hours and air conditioning',
      summary: 'Quiet hours inside and out, and air conditioning with the doors and windows closed.',
      grounds: 'house',
      published: air,
      cited,
      scopeNote: '',
      etiquette: 'Close the doors and windows while the air conditioning runs, and keep the house quiet after hours.',
      steps: [
        stayRule,
        listed(air),
        quiet && !stayRule.includes(quiet) ? quiet : '',
        'Close the doors and windows while the air conditioning runs.',
        'Leave the air conditioning where the house set it when you go.',
        'If it will not cool, copy a Nora help note.',
        STAY_POINTER,
      ].filter(Boolean),
    });
    if (card) cards.push(card);
  }

  return cards;
}

/** Quick-start cards for one house. A River wing changes the grounds wording only. */
export function howToCards(house: HouseId, wing?: string | null): HowToCard[] {
  const known = knownHouse(house);
  if (!known) return [];
  if (known === 'ranch') return ranchCards();
  if (known === 'lindon') return lindonCards();
  return riverCards(resolveHowToWing(known, wing) ?? 'whole');
}

function isCategory(value: string): value is HowToCategory {
  return (HOW_TO_CATEGORIES as readonly string[]).includes(value);
}

function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function haystack(card: HowToCard): string {
  return fold(
    [
      card.title,
      card.summary,
      card.etiquette,
      card.published,
      card.category,
      HOW_TO_CATEGORY_LABEL[card.category],
      card.grounds,
      ...card.steps,
      ...card.cited,
    ].join(' '),
  );
}

/**
 * Instant search. Blank query returns every card. Extra words must all match.
 * Pass a category chip to narrow the same list. The input array is not changed.
 */
export function filterHowToCards(
  cards: readonly HowToCard[],
  query: string,
  category?: HowToCategory | 'all' | null,
): HowToCard[] {
  let next = [...cards];
  if (category && category !== 'all') {
    if (!isCategory(category)) return [];
    next = next.filter((card) => card.category === category);
  }
  const needle = fold(query ?? '');
  if (!needle) return next;
  const terms = needle.split(' ').filter(Boolean);
  return next.filter((card) => {
    const hay = haystack(card);
    return terms.every((term) => hay.includes(term));
  });
}

function readCardRef(house: HouseId, cardId: string): { id: string; wing: string | null } {
  const raw = cardId.trim();
  const match = /^(whole|main|rec|garage):([a-z0-9-]+)$/.exec(raw);
  if (!match) return { id: raw, wing: null };
  if (house !== 'river') return { id: match[2] ?? raw, wing: null };
  return { id: match[2] ?? raw, wing: match[1] ?? null };
}

function sanitizeNote(note: string | undefined): string {
  const text = (note ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (!isHowToPublic(text) || text.length > 400) {
    return `A private detail was left off this note. Use the live unlocked stay card inside ${STAY_CARD_PATH}`;
  }
  return text;
}

/**
 * One-tap troubleshooting note for Nora. `cardId` may be `barrel-sauna` or
 * `rec:barrel-sauna` when the visible River wing should be quoted.
 */
export function formatNoraHelpNote(house: HouseId, cardId: string, note?: string): string {
  const known = knownHouse(house);
  const houseName = known ? HOUSE_NAME[known] : 'This house';
  const guest = sanitizeNote(note);
  const guestLine = `Guest note: ${guest || 'The steps on this card did not clear the snag.'}`;
  const stayLine = `Live unlocked stay card: ${STAY_CARD_PATH}`;
  const head = ['Nora help note', `House: ${houseName}`];
  if (!known) {
    return [...head, 'No matching how-to card for this stay.', guestLine, 'Ask Nora to help with this stay.', stayLine].join('\n');
  }
  const ref = readCardRef(known, cardId);
  const card = howToCards(known, ref.wing).find((item) => item.id === ref.id);
  if (!card) {
    return [...head, 'No matching how-to card for this stay.', guestLine, 'Ask Nora to help with this stay.', stayLine].join('\n');
  }
  const lines = [
    ...head,
    `Card: ${card.title}`,
    `Published: ${card.published}`,
    card.scopeNote ? `Scope: ${card.scopeNote}` : '',
    `Etiquette: ${card.etiquette}`,
    'Steps already on the card:',
    ...card.steps.map((step, index) => `${index + 1}. ${step}`),
    guestLine,
    'Ask Nora to help with this stay.',
    stayLine,
  ].filter((line) => line.length > 0);
  return lines.join('\n');
}
