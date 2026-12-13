/**
 * One guest note at a time, for the owner dashboard.
 *
 * The reply is built from the words in that note and from the published house profile
 * (`house-catalog` and `house-stay`). Stars, when the operator records them, belong to
 * that single review. This module does not average them and does not invent a review
 * the guest did not write.
 *
 * `hideLindon` drops every Lindon note, reply, and follow-up before a partner can see it.
 */
import { cardAmenities, houseFacts, houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

export type ReviewHouseId = HouseId;
export type ReviewChannel = 'direct' | 'airbnb' | 'vrbo' | 'google';
export type ReviewSentiment = 'delighted' | 'mixed' | 'friction_recovery';
export type ReviewTheme =
  | 'cleanliness'
  | 'smart_home'
  | 'hot_tub_sauna'
  | 'river_canyon'
  | 'communication'
  | 'group_fit';
export type Warmth = 'understated' | 'warm' | 'generous';
export type Conciseness = 'brief' | 'balanced' | 'full';
export type GuestStars = 1 | 2 | 3 | 4 | 5;

export const REVIEW_HOUSES: readonly ReviewHouseId[] = ['river', 'ranch', 'lindon'];
export const REVIEW_CHANNELS: readonly ReviewChannel[] = ['direct', 'airbnb', 'vrbo', 'google'];
export const REVIEW_THEMES: readonly ReviewTheme[] = [
  'cleanliness',
  'smart_home',
  'hot_tub_sauna',
  'river_canyon',
  'communication',
  'group_fit',
];
export const REVIEW_REPUTATION_STORAGE_KEY = 'uml-review-reputation-v1';

const HOUSE_NAME: Record<ReviewHouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const HOUSE_PATH: Record<ReviewHouseId, string> = {
  river: '/properties/river/',
  ranch: '/properties/ranch/',
  lindon: '/properties/lindon/',
};

const THEME_RE: Record<ReviewTheme, RegExp> = {
  cleanliness:
    /\b(?:clean(?:liness|er)?|spotless|immaculate|pristine|dirty|filthy|stains?|stained|towels?|linens?|dusty?|smells?|smelled|odor|housekeeping|tidy|trash|hair)\b/i,
  smart_home:
    /\b(?:wi-?fi|internet|thermostat|smart\s*tvs?|remotes?|keypads?|door\s*codes?|chargers?|charging|speakers?|alexa|nest|smart\s*home|locked)\b/i,
  hot_tub_sauna: /\b(?:hot\s*tubs?|hottub|jacuzzi|saunas?|pergola)\b/i,
  river_canyon: /\b(?:river|canyon|vivian|sundance|waterfall|bridal|fishing|trail|provo)\b/i,
  communication:
    /\b(?:communicat\w*|respond\w*|responses?|messages?|messaged|check-?in|instructions|ghosted|ignored|repl(?:y|ied|ies)|reachable|unresponsive)\b/i,
  group_fit:
    /\b(?:groups?|family|reunion|kids|children|beds?|bedrooms?|slept|sleeping|kitchens?|game\s*rooms?|bunks?|part(?:y|ies)|crowds?|cramped|everyone|kings?)\b/i,
};

const DELIGHT_RE: RegExp[] = [
  /\bloved?\b/i,
  /\bwonderful\b/i,
  /\bbeautiful\b/i,
  /\bperfect\b/i,
  /\bamazing\b/i,
  /\bspotless\b/i,
  /\bimmaculate\b/i,
  /\blovely\b/i,
  /\bexcellent\b/i,
  /\bgreat\b/i,
  /\bcomfortable\b/i,
  /\bhighly recommend\b/i,
  /\bthank(?:s| you)\b/i,
  /\bbest stay\b/i,
];

const STRONG_RE: RegExp[] = [
  /\bdirty\b/i,
  /\bfilthy\b/i,
  /\bstained\b/i,
  /\brefund\b/i,
  /\bnever again\b/i,
  /\bunsafe\b/i,
  /\bterrible\b/i,
  /\bawful\b/i,
  /\bhorrible\b/i,
  /\bbroken\b/i,
  /\blocked out\b/i,
  /\bcould(?: not|n't) get in\b/i,
  /\bno (?:response|reply)\b/i,
  /\bnever (?:responded|replied|heard)\b/i,
  /\bnobody responded\b/i,
  /\bno one responded\b/i,
  /\bdisappointed\b/i,
  /\bdid(?: not|n't) work\b/i,
  /\b(?:was|were) not working\b/i,
  /\bwasn't working\b/i,
  /\bnot working\b/i,
  /\bhot tub was (?:cold|down|dirty|broken)\b/i,
  /\bsauna (?:was )?(?:cold|down|broken|didn't|did not)\b/i,
];

const MILD_RE: RegExp[] = [
  /\bwish\b/i,
  /\bminor\b/i,
  /\ba bit\b/i,
  /\bwould have liked\b/i,
  /\bnot quite\b/i,
  /\bslow\b/i,
  /\bsmall issue\b/i,
];

const CONTRAST_RE = /\b(?:but|however|although|except|aside from|other than)\b/i;
const SHORT_NOTE = 8;
const SCENERY_NOTE = 40;

export type FeedbackInput = {
  id?: string;
  house: ReviewHouseId;
  channel: ReviewChannel;
  guestName?: string;
  text: string;
  /** Stars on this one review, if the channel showed them. Never an average. */
  guestStars?: GuestStars;
};

export type ReplyTone = {
  warmth?: Warmth;
  conciseness?: Conciseness;
};

export type ReviewOptions = {
  hideLindon?: boolean;
};

export type ClassifiedFeedback = {
  sentiment: ReviewSentiment;
  themes: ReviewTheme[];
  frictionThemes: ReviewTheme[];
  friction: boolean;
  thin: boolean;
  guestCalledItFiveStars: boolean;
  delightSignals: string[];
  frictionSignals: string[];
};

export type HostReplyDraft = {
  channel: ReviewChannel;
  house: ReviewHouseId;
  sentiment: ReviewSentiment;
  warmth: Warmth;
  conciseness: Conciseness;
  body: string;
  invitesReturn: boolean;
  recovery: boolean;
  grounding: string[];
};

export type RecoveryItem = {
  id: string;
  priority: 'P1' | 'P2';
  theme: ReviewTheme | 'stay';
  text: string;
};

export type TriageResult = {
  id: string;
  house: ReviewHouseId;
  channel: ReviewChannel;
  guestLabel: string;
  text: string;
  sentiment: ReviewSentiment;
  themes: ReviewTheme[];
  frictionThemes: ReviewTheme[];
  friction: boolean;
  thin: boolean;
  guestCalledItFiveStars: boolean;
  delightSignals: string[];
  frictionSignals: string[];
  evidence: Partial<Record<ReviewTheme, string>>;
  reply: HostReplyDraft;
  actions: RecoveryItem[];
};

export type ReviewQueue = {
  items: TriageResult[];
  hiddenLindon: number;
};

export type FollowUpAction = RecoveryItem & { done: boolean };

export type StudioEntry = {
  id: string;
  house: ReviewHouseId;
  channel: ReviewChannel;
  guestLabel: string;
  text: string;
  sentiment: ReviewSentiment;
  themes: ReviewTheme[];
  frictionThemes: ReviewTheme[];
  friction: boolean;
  reply: string;
  actions: FollowUpAction[];
  savedAt: string;
};

export type StudioState = {
  entries: StudioEntry[];
};

export function visibleHouses(hideLindon?: boolean): ReviewHouseId[] {
  return hideLindon ? ['river', 'ranch'] : [...REVIEW_HOUSES];
}

export function redactSecrets(text: string): string {
  const patterns = [
    /\b(?:door|gate|entry)\s*codes?\b(?:\s*(?:is|was|:))?\s*[A-Za-z0-9#-]{3,16}/gi,
    /\b(?:wi-?fi|wifi|wireless)\s*(?:password|passcode|code)\b(?:\s*(?:is|was|:))?\s*\S+/gi,
    /\b(?:password|passcode)\b(?:\s*(?:is|was|:))?\s*\S+/gi,
    /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g,
  ];
  let out = text;
  for (const pattern of patterns) out = out.replace(pattern, '[redacted]');
  return out;
}

export function guestLabel(name: string | undefined): string {
  const clean = redactSecrets(name ?? '')
    .replace(/[^\p{L}\s'.-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  return clean || 'Guest';
}

function isHouse(value: string): value is ReviewHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isChannel(value: string): value is ReviewChannel {
  return value === 'direct' || value === 'airbnb' || value === 'vrbo' || value === 'google';
}

function isSentiment(value: string): value is ReviewSentiment {
  return value === 'delighted' || value === 'mixed' || value === 'friction_recovery';
}

function isTheme(value: string): value is ReviewTheme {
  return (REVIEW_THEMES as readonly string[]).includes(value);
}

function isStars(value: number): value is GuestStars {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

function hits(text: string, patterns: readonly RegExp[]): string[] {
  const found: string[] = [];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match?.[0]) continue;
    const word = match[0].toLowerCase();
    if (!found.includes(word)) found.push(word);
  }
  return found;
}

function themesIn(text: string): ReviewTheme[] {
  return REVIEW_THEMES.filter((theme) => THEME_RE[theme].test(text));
}

function orderedThemes(text: string, themes: readonly ReviewTheme[]): ReviewTheme[] {
  return [...themes].sort((a, b) => {
    const ai = text.search(THEME_RE[a]);
    const bi = text.search(THEME_RE[b]);
    return (ai < 0 ? 9999 : ai) - (bi < 0 ? 9999 : bi);
  });
}

export function guestCalledItFiveStars(text: string, guestStars?: GuestStars): boolean {
  const negated =
    /\b(?:not|never|no|barely|hardly|wasn'?t|isn'?t)\b[^.]{0,40}\b(?:five[\s-]?stars?|5[\s-]?stars?)\b/i.test(
      text,
    );
  if (negated) return false;
  if (guestStars === 5) return true;
  return /\bfive[\s-]?stars?\b|\b5[\s-]?stars?\b|\b5\s*\/\s*5\b/i.test(text);
}

function sentimentOf(delight: boolean, strong: boolean, mild: boolean, stars?: GuestStars): ReviewSentiment {
  if (strong || (stars !== undefined && stars <= 2)) return 'friction_recovery';
  if (stars === 3) return 'mixed';
  if (mild && delight) return 'mixed';
  if (mild) return 'friction_recovery';
  if (delight || (stars !== undefined && stars >= 4)) return 'delighted';
  return 'mixed';
}

export function classifyFeedback(text: string, guestStars?: GuestStars): ClassifiedFeedback {
  const note = text ?? '';
  const delightSignals = hits(note, DELIGHT_RE);
  const strongSignals = hits(note, STRONG_RE);
  const mildSignals = hits(note, MILD_RE);
  const calledFive = guestCalledItFiveStars(note, guestStars);
  const contrast = CONTRAST_RE.test(note);
  const strong = strongSignals.length > 0;
  const mild = mildSignals.length > 0 || (contrast && delightSignals.length > 0 && !strong);
  const delight = delightSignals.length > 0 || calledFive || (guestStars !== undefined && guestStars >= 4);
  const sentiment = sentimentOf(delight, strong, mild, guestStars);
  const themes = themesIn(note);
  const parts = note.split(/\b(?:but|however|although|except|aside from|other than)\b/i);
  let frictionThemes: ReviewTheme[] = [];
  if (sentiment !== 'delighted') {
    frictionThemes = parts.length > 1 ? themesIn(parts.slice(1).join(' ')) : themes;
  }
  const friction =
    strong || mild || (guestStars !== undefined && guestStars <= 3) || frictionThemes.length > 0;
  const thin =
    note.trim().length === 0 ||
    (delightSignals.length === 0 && strongSignals.length === 0 && mildSignals.length === 0 && !calledFive && guestStars === undefined);
  const frictionSignals = [...strongSignals, ...mildSignals];
  if (guestStars !== undefined && guestStars <= 2) frictionSignals.push('low stars');
  else if (guestStars === 3) frictionSignals.push('middling stars');
  return {
    sentiment,
    themes,
    frictionThemes,
    friction: sentiment === 'delighted' ? false : friction,
    thin,
    guestCalledItFiveStars: calledFive,
    delightSignals,
    frictionSignals,
  };
}

export function themeEvidence(text: string): Partial<Record<ReviewTheme, string>> {
  const redacted = redactSecrets(text);
  const evidence: Partial<Record<ReviewTheme, string>> = {};
  for (const theme of REVIEW_THEMES) {
    if (!THEME_RE[theme].test(text)) continue;
    const match = redacted.match(THEME_RE[theme]);
    evidence[theme] = match && !/redacted/i.test(match[0]) ? match[0] : 'noted privately';
  }
  return evidence;
}

function hashId(source: string): string {
  let hash = 5381;
  for (let i = 0; i < source.length; i += 1) hash = Math.imul(hash, 33) ^ source.charCodeAt(i);
  return `rev_${(hash >>> 0).toString(16)}`;
}

export function feedbackId(input: Pick<FeedbackInput, 'id' | 'house' | 'channel' | 'text'>): string {
  const given = input.id?.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (given) return given;
  return hashId(`${input.house}|${input.channel}|${redactSecrets(input.text).trim().toLowerCase()}`);
}

function punctuate(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('—')) return trimmed;
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function phraseList(items: readonly string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function address(label: string, sentence: string): string {
  if (label === 'Guest') return sentence;
  return `${label}, ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`;
}

function channelName(channel: ReviewChannel): string {
  if (channel === 'airbnb') return 'Airbnb';
  if (channel === 'vrbo') return 'Vrbo';
  if (channel === 'google') return 'Google';
  return 'a direct note';
}

function amenityItems(house: ReviewHouseId): string[] {
  return houseProfile(house).amenityGroups.flatMap((group) => group.items);
}

function publishedLine(house: ReviewHouseId, theme: ReviewTheme, text: string): string | null {
  const profile = houseProfile(house);
  const name = HOUSE_NAME[house];
  const highlight = (icon: (typeof profile.highlights)[number]['icon']) =>
    profile.highlights.find((item) => item.icon === icon);

  if (theme === 'cleanliness') {
    const linens = amenityItems(house).find((item) => /linen/i.test(item));
    return linens
      ? `${linens} are part of what the listing promises, and the house should feel ready when you arrive.`
      : `The house should feel ready when you arrive, the way the listing describes ${name}.`;
  }
  if (theme === 'smart_home') {
    const bits = amenityItems(house).filter((item) => /wi-fi|smart tv|ev charger|workspace/i.test(item));
    return bits.length > 0
      ? `The listing includes ${phraseList(bits)}.`
      : `We will stay with the equipment ${name} actually lists.`;
  }
  if (theme === 'hot_tub_sauna') {
    const tub = highlight('tub');
    if (!tub) return `${name} does not list a hot tub or sauna, so this note stays with what the house actually offers.`;
    return `${tub.title}. ${tub.detail}`;
  }
  if (theme === 'river_canyon') {
    const water = highlight('water');
    if (water && /river|canyon|vivian/i.test(`${water.title} ${water.detail}`)) return `${water.title}. ${water.detail}`;
    const nearby = profile.amenityGroups.find((group) => group.title === 'Nearby');
    const canyon = nearby?.items.find((item) => /canyon|river|sundance/i.test(item));
    return canyon ? `Nearby, the listing notes ${canyon}.` : profile.setting;
  }
  if (theme === 'communication') {
    const stay = houseStay(house);
    return `Check-in is ${stay.checkIn}, and check-out is ${stay.checkOut}.`;
  }
  const games = highlight('games');
  const group = highlight('group') ?? highlight('bed') ?? highlight('kitchen');
  const picked = games && /\bgame\s*room\b|\bpool table\b|\barcade\b/i.test(text) ? games : group;
  const guests = houseFacts(house).find((fact) => fact.label === 'Guests')?.value;
  if (!picked) return guests ? `${profile.tagline} ${guests}.` : profile.tagline;
  return guests ? `${picked.title}. ${picked.detail} ${guests}.` : `${picked.title}. ${picked.detail}`;
}

function recoveryLine(house: ReviewHouseId, theme: ReviewTheme | 'stay'): string {
  const name = HOUSE_NAME[house];
  const stay = houseStay(house);
  const tub = houseProfile(house).highlights.find((item) => item.icon === 'tub');
  const guests = houseFacts(house).find((fact) => fact.label === 'Guests')?.value;
  if (theme === 'cleanliness') {
    return `We will walk ${name} before the next arrival so linens, baths, and floors match what the listing promises.`;
  }
  if (theme === 'smart_home') {
    return `We will check the equipment the listing actually names at ${name} before the next check-in.`;
  }
  if (theme === 'hot_tub_sauna') {
    return tub
      ? `We will check the ${tub.title.toLowerCase()} at ${name} before the next arrival.`
      : `${name} does not list a hot tub or sauna. We will not describe one, and we will clarify what you needed.`;
  }
  if (theme === 'river_canyon') {
    return `What you shared about the setting at ${name} will be answered with the facts the listing already publishes.`;
  }
  if (theme === 'communication') {
    return `We will answer this thread today, and the next arrival note will go out before check-in at ${stay.checkIn}.`;
  }
  if (theme === 'group_fit') {
    return guests
      ? `We will check the next party against the published ${guests} at ${name}.`
      : `We will check the next party against the published occupancy at ${name}.`;
  }
  return `We are already looking into it at ${name}, and we will make it right before the next guest arrives.`;
}

function actionText(house: ReviewHouseId, theme: ReviewTheme | 'stay'): string {
  const name = HOUSE_NAME[house];
  const stay = houseStay(house);
  const tub = houseProfile(house).highlights.find((item) => item.icon === 'tub');
  const guests = houseFacts(house).find((fact) => fact.label === 'Guests')?.value;
  if (theme === 'cleanliness') {
    return `Internal P1: Housekeeping walks ${name} before the next arrival and confirms linens, baths, and floors against the listing.`;
  }
  if (theme === 'smart_home') {
    return `Internal P1: Confirm the listed equipment at ${name} before the next check-in, and keep entry details out of the guest reply.`;
  }
  if (theme === 'hot_tub_sauna') {
    return tub
      ? `Internal P1: Check ${tub.title.toLowerCase()} at ${name} for heat, cover, and cleanliness before the next arrival.`
      : `Internal P1: ${name} does not list a hot tub or sauna. Confirm the expectation privately and do not describe an amenity the listing omits.`;
  }
  if (theme === 'river_canyon') {
    return `Internal P1: Keep any setting reply for ${name} inside the published listing facts.`;
  }
  if (theme === 'communication') {
    return `Internal P1: Answer this thread today and queue the next arrival note so it goes out before check-in (${stay.checkIn}).`;
  }
  if (theme === 'group_fit') {
    return guests
      ? `Internal P1: Check the next party against the published ${guests} at ${name} before another quote goes out.`
      : `Internal P1: Check the next party against published occupancy at ${name} before another quote goes out.`;
  }
  return `Internal P1: Assign an owner for this note at ${name} before the next arrival.`;
}

function opening(label: string, sentiment: ReviewSentiment, warmth: Warmth, fiveStar: boolean): string {
  if (sentiment === 'friction_recovery') {
    if (warmth === 'understated') return address(label, 'Thank you for telling us plainly.');
    if (warmth === 'generous') {
      return address(label, 'Thank you for trusting us with this. We are sorry the stay fell short of the house we keep.');
    }
    return address(label, 'Thank you for telling us. We are sorry the stay fell short.');
  }
  if (sentiment === 'mixed') {
    if (warmth === 'understated') return address(label, 'Thank you for the careful note.');
    if (warmth === 'generous') {
      return address(label, 'Thank you for the careful note. We are grateful you told us what worked and what did not.');
    }
    return address(label, 'Thank you for the careful note. We are glad you wrote both parts.');
  }
  if (fiveStar) {
    if (warmth === 'understated') return address(label, 'Thank you for the five-star note.');
    if (warmth === 'generous') {
      return address(label, 'Thank you for the five-star kindness. We are grateful you spent these days with us.');
    }
    return address(label, 'Thank you for the five-star note. It means a great deal.');
  }
  if (warmth === 'understated') return address(label, 'Thank you for writing.');
  if (warmth === 'generous') return address(label, 'Thank you for writing. We are grateful you spent these days with us.');
  return address(label, 'Thank you for writing. It means a great deal.');
}

function delightedClose(channel: ReviewChannel, house: ReviewHouseId): string {
  const name = HOUSE_NAME[house];
  const path = HOUSE_PATH[house];
  if (channel === 'direct') {
    return `When you want another stay at ${name}, write us and we will look at dates with you directly. The house page is ${path}.`;
  }
  if (channel === 'google') {
    return `Thank you for the Google review. When you want another stay at ${name}, we would be glad to host you directly. The house page is ${path}.`;
  }
  if (channel === 'vrbo') {
    return `Thank you for the Vrbo note. We would be glad to welcome you back to ${name}.`;
  }
  return `Thank you for taking the time to share this on Airbnb. We would be glad to welcome you back to ${name}.`;
}

function recoveryClose(channel: ReviewChannel, house: ReviewHouseId): string {
  const name = HOUSE_NAME[house];
  if (channel === 'direct') {
    return `If you decide to return to ${name}, write us directly and we will give that stay extra care.`;
  }
  if (channel === 'google') {
    return `Thank you for the Google review. If you come back to ${name}, you can reach us directly.`;
  }
  if (channel === 'vrbo') return `Thank you for the Vrbo note. If you return to ${name}, we will be ready.`;
  return `Thank you for writing this on Airbnb. If you return to ${name}, we will be ready.`;
}

function cardLine(house: ReviewHouseId): string {
  return `The public card reads: ${cardAmenities(house).join(' · ')}.`;
}

const HIGHLIGHT_STOP = new Set([
  'across',
  'about',
  'under',
  'their',
  'there',
  'which',
  'where',
  'house',
  'guest',
  'every',
  'adult',
  'short',
  'drive',
  'close',
  'large',
  'built',
  'group',
]);

function echoedHighlight(house: ReviewHouseId, text: string): string | null {
  const hit = houseProfile(house).highlights.find((item) => {
    const words = item.title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 5 && !HIGHLIGHT_STOP.has(word));
    return words.some((word) => text.toLowerCase().includes(word));
  });
  if (!hit) return null;
  return `${hit.title}. ${hit.detail}`;
}

function holdReply(
  input: FeedbackInput,
  classified: ClassifiedFeedback,
  warmth: Warmth,
  conciseness: Conciseness,
): HostReplyDraft {
  const where = channelName(input.channel);
  return {
    channel: input.channel,
    house: input.house,
    sentiment: classified.sentiment,
    warmth,
    conciseness,
    body: redactSecrets(
      punctuate(`Paste the guest's own words before a reply goes out on ${where}.`) + ' — Utah Mountain Luxury',
    ),
    invitesReturn: false,
    recovery: false,
    grounding: [],
  };
}

export function draftHostReply(
  input: FeedbackInput,
  tone: ReplyTone = {},
  options: ReviewOptions = {},
): HostReplyDraft | null {
  if (!isHouse(input.house) || !isChannel(input.channel)) return null;
  if (options.hideLindon && input.house === 'lindon') return null;
  const warmth = tone.warmth ?? 'warm';
  const conciseness = tone.conciseness ?? 'balanced';
  const classified = classifyFeedback(input.text, input.guestStars);
  const blank = input.text.trim().length === 0;
  if (blank && input.guestStars === undefined) return holdReply(input, classified, warmth, conciseness);

  const label = guestLabel(input.guestName);
  const fiveStar = classified.sentiment === 'delighted' && classified.guestCalledItFiveStars;
  const open = opening(label, classified.sentiment, warmth, fiveStar);
  const close =
    classified.sentiment === 'delighted'
      ? delightedClose(input.channel, input.house)
      : recoveryClose(input.channel, input.house);

  const praiseThemes =
    classified.sentiment === 'friction_recovery'
      ? []
      : classified.sentiment === 'mixed'
        ? classified.themes.filter((theme) => !classified.frictionThemes.includes(theme))
        : classified.themes;
  const concernThemes = classified.sentiment === 'delighted' ? [] : classified.frictionThemes;
  const themeLines: string[] = [];
  for (const theme of orderedThemes(input.text, praiseThemes)) {
    const line = publishedLine(input.house, theme, input.text);
    if (line) themeLines.push(line);
  }
  const recoveryLines =
    concernThemes.length > 0
      ? orderedThemes(input.text, concernThemes).map((theme) => recoveryLine(input.house, theme))
      : classified.friction
        ? [recoveryLine(input.house, 'stay')]
        : [];

  const scenery = !blank && input.text.trim().length >= SCENERY_NOTE && classified.sentiment === 'delighted';
  const extras: string[] = [];
  if (scenery && conciseness !== 'brief') {
    const echo = echoedHighlight(input.house, input.text);
    if (echo && !themeLines.some((line) => echo.includes(line) || line.includes(echo))) extras.push(echo);
  }
  if (scenery && warmth === 'generous' && conciseness !== 'brief') extras.push(cardLine(input.house));
  if (scenery && conciseness === 'full') {
    const setting = houseProfile(input.house).setting;
    if (!themeLines.some((line) => line.includes(setting))) extras.push(setting);
  }

  const middle = classified.friction ? [...recoveryLines, ...themeLines, ...extras] : [...themeLines, ...extras];
  const kept = conciseness === 'brief' ? middle.slice(0, 1) : conciseness === 'balanced' ? middle.slice(0, 2) : middle;
  const grounding = kept.filter((line) => themeLines.includes(line) || extras.includes(line));
  const sign = '— Utah Mountain Luxury';
  const body = redactSecrets([...[open, ...kept, close].map(punctuate).filter(Boolean), sign].join(' '));
  const invitesReturn = /\b(?:another stay|welcome you back|if you return|if you come back|if you decide to return)\b/i.test(
    body,
  );
  return {
    channel: input.channel,
    house: input.house,
    sentiment: classified.sentiment,
    warmth,
    conciseness,
    body,
    invitesReturn,
    recovery: classified.friction,
    grounding,
  };
}

export function recoveryPlaybook(input: FeedbackInput, classified: ClassifiedFeedback): RecoveryItem[] {
  if (!classified.friction) return [];
  const themes: Array<ReviewTheme | 'stay'> = classified.frictionThemes.length > 0 ? classified.frictionThemes : ['stay'];
  const id = feedbackId(input);
  return themes.map((theme) => ({
    id: `${id}:${theme}`,
    priority: 'P1',
    theme,
    text: actionText(input.house, theme),
  }));
}

export function followUpPlan(input: FeedbackInput, classified: ClassifiedFeedback): RecoveryItem[] {
  const recovery = recoveryPlaybook(input, classified);
  if (recovery.length > 0) return recovery;
  if (!input.text.trim() || classified.thin || input.text.trim().length < SHORT_NOTE) return [];
  return [
    {
      id: `${feedbackId(input)}:post`,
      priority: 'P2',
      theme: 'stay',
      text: `Internal P2: Post the thank-you on ${channelName(input.channel)}, then note a direct return if they write back.`,
    },
  ];
}

export function replySafetyIssues(body: string): Array<'secret' | 'defensive' | 'rating'> {
  const issues: Array<'secret' | 'defensive' | 'rating'> = [];
  if (
    /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/.test(body) ||
    /\b(?:door\s*codes?|gate\s*codes?|wi-?fi\s*password|wifi\s*password|passcode)\b/i.test(body)
  ) {
    issues.push('secret');
  }
  if (/\b(?:unfortunately|your fault|as we stated|you should have|per our policy|but you|however you)\b/i.test(body)) {
    issues.push('defensive');
  }
  if (/\brated\s+\d(?:\.\d)?\b|\b\d\.\d\s*\/\s*5\b|\bstar average\b|\bout of 5\b/i.test(body)) issues.push('rating');
  return issues;
}

export function triageFeedback(
  input: FeedbackInput,
  tone: ReplyTone = {},
  options: ReviewOptions = {},
): TriageResult | null {
  if (!isHouse(input.house) || !isChannel(input.channel)) return null;
  if (options.hideLindon && input.house === 'lindon') return null;
  const classified = classifyFeedback(input.text, input.guestStars);
  const reply = draftHostReply(input, tone, options);
  if (!reply) return null;
  return {
    id: feedbackId(input),
    house: input.house,
    channel: input.channel,
    guestLabel: guestLabel(input.guestName),
    text: redactSecrets(input.text).trim().slice(0, 4000),
    sentiment: classified.sentiment,
    themes: classified.themes,
    frictionThemes: classified.frictionThemes,
    friction: classified.friction,
    thin: classified.thin,
    guestCalledItFiveStars: classified.guestCalledItFiveStars,
    delightSignals: classified.delightSignals,
    frictionSignals: classified.frictionSignals,
    evidence: themeEvidence(input.text),
    reply,
    actions: input.text.trim() ? followUpPlan(input, classified) : [],
  };
}

export function triageQueue(
  inputs: readonly FeedbackInput[],
  tone: ReplyTone = {},
  options: ReviewOptions = {},
): ReviewQueue {
  let hiddenLindon = 0;
  const items: TriageResult[] = [];
  for (const input of inputs) {
    if (options.hideLindon && input.house === 'lindon') {
      hiddenLindon += 1;
      continue;
    }
    const item = triageFeedback(input, tone, options);
    if (item) items.push(item);
  }
  return { items, hiddenLindon };
}

export function emptyStudioState(): StudioState {
  return { entries: [] };
}

export function entryFromTriage(item: TriageResult, savedAt: string): StudioEntry {
  return {
    id: item.id,
    house: item.house,
    channel: item.channel,
    guestLabel: item.guestLabel,
    text: redactSecrets(item.text).slice(0, 4000),
    sentiment: item.sentiment,
    themes: [...item.themes],
    frictionThemes: [...item.frictionThemes],
    friction: item.friction,
    reply: redactSecrets(item.reply.body),
    actions: item.actions.map((action) => ({ ...action, done: false })),
    savedAt,
  };
}

export function rememberTriage(
  state: StudioState,
  item: TriageResult,
  savedAt: string,
  options: ReviewOptions = {},
): StudioState {
  if (options.hideLindon && item.house === 'lindon') return state;
  const prior = state.entries.find((entry) => entry.id === item.id);
  const entry = entryFromTriage(item, savedAt);
  entry.actions = entry.actions.map((action) => ({
    ...action,
    done: prior?.actions.find((existing) => existing.id === action.id)?.done ?? false,
  }));
  return { entries: [entry, ...state.entries.filter((existing) => existing.id !== entry.id)].slice(0, 40) };
}

export function setActionDone(state: StudioState, entryId: string, actionId: string, done: boolean): StudioState {
  return {
    entries: state.entries.map((entry) =>
      entry.id !== entryId
        ? entry
        : { ...entry, actions: entry.actions.map((action) => (action.id === actionId ? { ...action, done } : action)) },
    ),
  };
}

export function removeFollowUp(state: StudioState, entryId: string): StudioState {
  return { entries: state.entries.filter((entry) => entry.id !== entryId) };
}

function parseAction(value: unknown): FollowUpAction | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = typeof record.id === 'string' ? record.id : '';
  const text = typeof record.text === 'string' ? redactSecrets(record.text) : '';
  const priority = record.priority === 'P1' || record.priority === 'P2' ? record.priority : null;
  const theme = record.theme === 'stay' || (typeof record.theme === 'string' && isTheme(record.theme)) ? record.theme : null;
  if (!id || !text || !priority || !theme) return null;
  return { id, text, priority, theme, done: record.done === true };
}

function parseEntry(value: unknown): StudioEntry | null {
  const record = asRecord(value);
  if (!record) return null;
  if (typeof record.house !== 'string' || !isHouse(record.house)) return null;
  if (typeof record.channel !== 'string' || !isChannel(record.channel)) return null;
  if (typeof record.sentiment !== 'string' || !isSentiment(record.sentiment)) return null;
  if (typeof record.id !== 'string' || typeof record.reply !== 'string' || typeof record.savedAt !== 'string') return null;
  const themes = Array.isArray(record.themes) ? record.themes.filter((theme): theme is ReviewTheme => typeof theme === 'string' && isTheme(theme)) : [];
  const frictionThemes = Array.isArray(record.frictionThemes)
    ? record.frictionThemes.filter((theme): theme is ReviewTheme => typeof theme === 'string' && isTheme(theme))
    : [];
  const actions = Array.isArray(record.actions) ? record.actions.flatMap((action) => {
    const parsed = parseAction(action);
    return parsed ? [parsed] : [];
  }) : [];
  return {
    id: record.id,
    house: record.house,
    channel: record.channel,
    guestLabel: guestLabel(typeof record.guestLabel === 'string' ? record.guestLabel : undefined),
    text: redactSecrets(typeof record.text === 'string' ? record.text : '').slice(0, 4000),
    sentiment: record.sentiment,
    themes,
    frictionThemes,
    friction: record.friction === true,
    reply: redactSecrets(record.reply),
    actions,
    savedAt: record.savedAt,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function parseStudioState(raw: string | null, hideLindon?: boolean): StudioState {
  if (!raw) return emptyStudioState();
  try {
    const parsed = asRecord(JSON.parse(raw));
    const entries = Array.isArray(parsed?.entries) ? parsed.entries.flatMap((entry) => {
      const item = parseEntry(entry);
      if (!item) return [];
      if (hideLindon && item.house === 'lindon') return [];
      return [item];
    }) : [];
    return { entries };
  } catch {
    return emptyStudioState();
  }
}

export function serializeStudioState(state: StudioState): string {
  return JSON.stringify({ entries: state.entries });
}

export function mergeStudioWrite(previousRaw: string | null, visible: readonly StudioEntry[], hideLindon?: boolean): string {
  const shown = (hideLindon ? visible.filter((entry) => entry.house !== 'lindon') : [...visible]).slice(0, 40);
  if (!hideLindon) return serializeStudioState({ entries: shown });
  const hidden = parseStudioState(previousRaw, false).entries.filter((entry) => entry.house === 'lindon');
  return serializeStudioState({ entries: [...shown, ...hidden] });
}

export function isGuestStars(value: number): value is GuestStars {
  return isStars(value);
}
