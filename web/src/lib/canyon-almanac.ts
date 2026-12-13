/**
 * Provo Canyon, Mount Timpanogos, and Wasatch Back fireside almanac.
 *
 * Chapters are timeless place essays: limestone and the Timpanogos caves,
 * the Provo River canyon, Bridal Veil Falls, Vivian Park's rail-trail,
 * Sundance and the North Fork, Heber Valley rail and Midway's springs,
 * and the Wasatch pattern of lake-effect snow and dry night skies.
 *
 * No fares, hours, phone numbers, or ratings are stated. Seasonal access
 * stays with each site. Reading nooks follow the published house boundaries:
 * River House at Vivian Park, Ranch House on the foothills, Lindon House
 * in the valley, and a together scope that is River plus Ranch only.
 *
 * Pure functions never touch the DOM. Bookmarks and the group note go
 * through a Storage-shaped adapter under `uml-canyon-almanac-v1:<house>`.
 */

import type { HouseId } from './market/types';

export const ALMANAC_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type AlmanacHouse = HouseId | 'together';

export const ALMANAC_TOPICS = [
  'timpanogos_geology',
  'provo_canyon_vivian_park',
  'sundance_conservation',
  'heber_midway_heritage',
  'wasatch_snow_sky',
] as const;
export type AlmanacTopicId = (typeof ALMANAC_TOPICS)[number];
export type AlmanacTopic = 'all' | AlmanacTopicId;

export const ALMANAC_TOPIC_FILTERS = ['all', ...ALMANAC_TOPICS] as const;

export const ALMANAC_AUDIENCES = ['fireside_all_ages', 'kids_story_prompts', 'scenic_drive_notes'] as const;
export type AlmanacAudience = (typeof ALMANAC_AUDIENCES)[number];

export const ALMANAC_STORAGE_PREFIX = 'uml-canyon-almanac-v1';
export const ALMANAC_STORAGE_VERSION = 1;
export const MAX_ALMANAC_STORAGE_CHARS = 8000;
export const NOTE_LIMIT = 600;

export const SHEET_TITLE = 'Fireside Almanac & Drive-Notes Sheet';
export const COPY_BUTTON_LABEL = 'Copy Fireside Almanac Sheet';
export const RESET_BUTTON_LABEL = 'Reset Bookmarks';
export const SAVE_BUTTON_LABEL = 'Save for Tonight';
export const SAVED_BUTTON_LABEL = 'Saved for Tonight';
export const CARD_KICKER = 'Wasatch fireside almanac';
export const CARD_TITLE = 'Provo Canyon, Timpanogos & the Wasatch Back';
export const TOPIC_MIX_TITLE = 'Topic mix across the fireside almanac';

export const RIVER_QUIET_HOURS = '10:00 PM \u2013 6:00 AM';

export const ALMANAC_HONESTY =
  'These are enduring place stories for the fireside and the drive. They are not a weather forecast. Each site publishes its own access notes.';

export const ALMANAC_HOUSE_LABEL: Record<AlmanacHouse, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

export const TOPIC_LABEL: Record<AlmanacTopic, string> = {
  all: 'All stories',
  timpanogos_geology: 'Timpanogos & the cave',
  provo_canyon_vivian_park: 'Provo Canyon & Vivian Park',
  sundance_conservation: 'Sundance & the North Fork',
  heber_midway_heritage: 'Heber Valley & Midway',
  wasatch_snow_sky: 'Wasatch snow & sky',
};

export const TOPIC_SHORT: Record<AlmanacTopicId, string> = {
  timpanogos_geology: 'Timpanogos',
  provo_canyon_vivian_park: 'Provo Canyon',
  sundance_conservation: 'Sundance',
  heber_midway_heritage: 'Heber',
  wasatch_snow_sky: 'Snow & sky',
};

export const AUDIENCE_LABEL: Record<AlmanacAudience, string> = {
  fireside_all_ages: 'Fireside Reading',
  kids_story_prompts: "Kids' Story Prompts",
  scenic_drive_notes: 'Scenic-Drive Notes',
};

export type AlmanacStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type AlmanacChapter = {
  id: string;
  topic: AlmanacTopicId;
  title: string;
  summary: string;
  kidPrompt: string;
  driveCue: string;
  mapsQuery: string;
  mapsUrl: string;
};

export type ReadingSpot = {
  house: AlmanacHouse;
  headline: string;
  place: string;
  detail: string;
};

export type TopicMixBar = {
  topic: AlmanacTopicId;
  label: string;
  shortLabel: string;
  count: number;
  share: number;
};

export type AlmanacMemory = {
  v: typeof ALMANAC_STORAGE_VERSION;
  house: AlmanacHouse;
  chapterIds: readonly string[];
  note: string;
};

export type FiresideSheet = {
  title: typeof SHEET_TITLE;
  house: AlmanacHouse;
  houseLabel: string;
  topic: AlmanacTopic;
  audience: AlmanacAudience;
  saved: readonly AlmanacChapter[];
  note: string;
  text: string;
};

const CHAPTER_SEEDS: readonly Omit<AlmanacChapter, 'mapsUrl'>[] = [
  {
    id: 'timp-limestone',
    topic: 'timpanogos_geology',
    title: 'The Limestone Wall of Mount Timpanogos',
    summary:
      'Mount Timpanogos is the high peak that closes the east side of Utah Valley. Much of the mountain is ancient limestone that once lay far lower, then rose along the Wasatch fault system until it became the wall the valley measures itself against. The same pale cliff bands read from the canyon floor and from the foothills on the valley bench.',
    kidPrompt: 'If a seafloor turned into a cliff, what would you look for in the rock to show that it used to be underwater?',
    driveCue:
      'From Utah Valley the peak is the skyline. On SR-92 in American Fork Canyon, or on US-189 in Provo Canyon, watch the pale bands step up toward the summit.',
    mapsQuery: 'Mount Timpanogos Utah',
  },
  {
    id: 'timp-cave',
    topic: 'timpanogos_geology',
    title: 'Timpanogos Cave in American Fork Canyon',
    summary:
      'Timpanogos Cave National Monument protects a limestone cave system in American Fork Canyon, along SR-92 on the north flank of Mount Timpanogos. Three caverns — Hansen Cave, Middle Cave, and Timpanogos Cave — were dissolved by groundwater and later dressed with dripstone. The monument is known for helictites, the formations that curve and twist instead of hanging straight. A steep trail climbs from the canyon floor to the entrance. The National Park Service cares for the site.',
    kidPrompt: 'How can water hollow out a mountain, and then build stone icicles that twist in the dark?',
    driveCue:
      'Follow SR-92 into American Fork Canyon and watch for the national monument in the canyon bottom, before the Alpine Loop climbs toward the crest.',
    mapsQuery: 'Timpanogos Cave National Monument Utah',
  },
  {
    id: 'provo-river-cut',
    topic: 'provo_canyon_vivian_park',
    title: 'The River That Opened Provo Canyon',
    summary:
      'The Provo River gathers on the Wasatch back, crosses Heber Valley, and cuts a narrow gap west through the range into Utah Valley and on toward Utah Lake. Provo Canyon is that gap. US-189, the river, and the old rail grade share the floor between steep rock walls. The shape of the canyon is the river’s long work, not a single storm.',
    kidPrompt: 'What happens to a mountain if a river refuses to step aside?',
    driveCue:
      'US-189 enters the canyon at the edge of Orem and follows the water up past the falls toward Vivian Park and Deer Creek.',
    mapsQuery: 'Provo Canyon Utah',
  },
  {
    id: 'bridal-veil',
    topic: 'provo_canyon_vivian_park',
    title: 'Bridal Veil Falls, a Double Cataract',
    summary:
      'Bridal Veil Falls breaks into two leaps on the south wall of Provo Canyon. The upper cataract leaves a hanging side canyon. The lower cataract continues toward the Provo River. From the canyon floor the two tiers can read as one white thread against the cliff, then as a true double cataract when you are close. Mist is common when the falls are running.',
    kidPrompt: 'Why would a waterfall take two jumps instead of one long drop?',
    driveCue: 'Along US-189, watch the south wall of Provo Canyon for the paired falls and the turnout beneath them.',
    mapsQuery: 'Bridal Veil Falls Provo Canyon Utah',
  },
  {
    id: 'vivian-park',
    topic: 'provo_canyon_vivian_park',
    title: 'Vivian Park and the Rail-Trail Corridor',
    summary:
      'Vivian Park is a historic canyon hamlet on the Provo River, partway up Provo Canyon. Trains once used this corridor between Utah Valley and Heber Valley. The paved canyon trail now follows much of that former rail line, and the park is where the path, the hamlet, and the river meet.',
    kidPrompt: 'If a walking path used to be a railroad, what clues would you look for along the ground?',
    driveCue:
      'The canyon trail and US-189 both reach Vivian Park. The river stays beside the corridor the whole way in from the valley.',
    mapsQuery: 'Vivian Park Provo Canyon Utah',
  },
  {
    id: 'sundance-north-fork',
    topic: 'sundance_conservation',
    title: 'Sundance and the North Fork',
    summary:
      'Sundance Mountain Resort stands in the North Fork of Provo Canyon, under the wall of Mount Timpanogos. Robert Redford’s stewardship of this North Fork land set the place apart: a mountain resort kept close to the creek, the aspen, and the forest. The North Fork is a side canyon off the main Provo Canyon highway, quieter than the US-189 floor and still part of the same range.',
    kidPrompt: 'How can a place for skiing also be a place that tries to leave the forest standing?',
    driveCue:
      'From Provo Canyon, the road up the North Fork is the scenic turn. Aspen slopes and the Timpanogos wall close in together.',
    mapsQuery: 'Sundance Mountain Resort Utah',
  },
  {
    id: 'sundance-arts',
    topic: 'sundance_conservation',
    title: 'Arts, Recreation, and the Conservation Legacy',
    summary:
      'The North Fork stewardship that shaped Sundance also made room for art. The Sundance Institute grew from Robert Redford’s wish to give independent storytellers a mountain home, beside hiking, skiing, and rooms that look into the trees. The lasting idea blends mountain recreation, arts, and land preservation.',
    kidPrompt: 'If you were guarding a creek and telling stories, where would you put the theater?',
    driveCue:
      'On the North Fork road, notice how the buildings cluster instead of spreading across the mountainside. That clustering is the conservation idea you can see from the car.',
    mapsQuery: 'North Fork Provo Canyon Utah',
  },
  {
    id: 'heber-valley',
    topic: 'heber_midway_heritage',
    title: 'Heber Valley, High Above the Canyon',
    summary:
      'East of the Wasatch crest, Heber Valley is a high mountain valley of meadows, the upper Provo River, and ranch country. Heber City is the valley’s main town. The valley sits higher and cooler than Utah Valley, which is why the Wasatch back feels like another country once the canyon climb is behind you. Settlement followed the grass, the river, and later the railroad.',
    kidPrompt: 'Why would families farm a high, cold valley when a lower valley sits on the other side of the mountain?',
    driveCue: 'US-189 climbs out of Provo Canyon, passes Deer Creek Reservoir, and opens into the Heber Valley floor.',
    mapsQuery: 'Heber Valley Utah',
  },
  {
    id: 'heber-rail',
    topic: 'heber_midway_heritage',
    title: 'Steam on the Heber Valley Railroad',
    summary:
      'The Heber Valley Railroad keeps heritage trains on the historic line that once linked Heber Valley with Provo Canyon. Steam locomotives are part of that heritage, running through meadows and along the Provo River toward the canyon and Vivian Park. Farther down the canyon, much of the same rail corridor is now a trail. The railroad publishes its own calendar. This almanac does not.',
    kidPrompt: 'What sounds would tell you a steam engine was coming up the valley before you could see it?',
    driveCue:
      'From the valley floor and along the river road toward the canyon, the rail line is visible beside the meadows on the way toward Vivian Park.',
    mapsQuery: 'Heber Valley Railroad Utah',
  },
  {
    id: 'midway-domes',
    topic: 'heber_midway_heritage',
    title: 'Midway’s Swiss Roots and Geothermal Domes',
    summary:
      'Midway, on the west side of Heber Valley, keeps a Swiss settlement heritage in its town story and in the chalet roofs along its streets. The ground is geothermal. Warm springs built rounded mineral mounds — the local hot pots — and the larger Homestead Crater, a hollow dome with a warm spring inside. The mounds are landforms you can read from the street.',
    kidPrompt: 'How can warm water under the ground build a hill you can see from the sidewalk?',
    driveCue:
      'Midway’s streets near the Homestead Crater show the chalet roofs and the low rounded mounds in the same view.',
    mapsQuery: 'Homestead Crater Midway Utah',
  },
  {
    id: 'wasatch-powder',
    topic: 'wasatch_snow_sky',
    title: 'Lake-Effect Moisture and High-Desert Powder',
    summary:
      'Wasatch snow often stays light. Many storms pick up extra moisture while crossing the Great Salt Lake, then rise and cool against the mountain wall. The snow that falls is frequently cold and dry — the high-desert side of a Utah winter — so it stays soft instead of packing into a heavy coastal snow. Timpanogos and the rest of the Wasatch are the barrier that wrings those clouds. This is a climate pattern, not a forecast for any single day.',
    kidPrompt: 'How can a salty lake help the snow on a mountain stay lighter?',
    driveCue:
      'After a storm, compare the valley floor with the canyon and the North Fork. Rain below and snow above can share the same morning. The lake may be out of sight. Its moisture is still part of the story.',
    mapsQuery: 'Wasatch Mountains Utah',
  },
  {
    id: 'canyon-stars',
    topic: 'wasatch_snow_sky',
    title: 'Crisp Nights and High-Desert Stars',
    summary:
      'Clear nights in Provo Canyon and on the Wasatch back are often cold and dry. High elevation and desert air leave the stars sharp when clouds stay away. City light from Utah Valley still glows down-canyon, so the clearest view is overhead and toward the ridges, not the brightness above the valley towns. Moonlight and cloud cover change what you can see. Nothing here predicts a given night.',
    kidPrompt: 'Why do stars look sharper on a cold, dry night than on a damp one?',
    driveCue:
      'Use only a turnout the highway already provides. From the Provo Canyon floor after dusk, look up, and remember that US-189 still carries traffic.',
    mapsQuery: 'Provo Canyon Utah',
  },
];

const READING_SPOTS: Record<AlmanacHouse, ReadingSpot> = {
  river: {
    house: 'river',
    headline: 'Main Lodge fireside',
    place: 'Main Lodge great room and the Vivian Park riverbank',
    detail: `Read in the Main Lodge great room, or on the riverside grounds at Vivian Park. The Recreation Wing is part of the same lodge. Quiet hours are ${RIVER_QUIET_HOURS}. The hot tub and the barrel sauna are outdoors; the reading seats are the great room and the riverbank.`,
  },
  ranch: {
    house: 'ranch',
    headline: 'Brick fireplace and pergola',
    place: 'Living room brick fireplace and the timber pergola',
    detail:
      'Read by the brick fireplace in the living room, or under the timber pergola on the fenced lawn. The house sits on the Lindon foothills, looking over Utah Valley toward Mount Timpanogos. A detached casita is on the grounds.',
  },
  lindon: {
    house: 'lindon',
    headline: 'Stone fireplace and porch',
    place: 'Living room stone fireplace and the covered front porch',
    detail:
      'Read by the stone fireplace in the living room, or on the covered front porch. The porch and the fenced yard face Utah Valley, with the Wasatch rising to the east. This is the Lindon House fireside seat.',
  },
  together: {
    house: 'together',
    headline: 'Canyon and foothill firesides',
    place: 'River House Main Lodge and Ranch House brick fireplace',
    detail:
      'This almanac is shared by the River House and Utah Mountain Ranch. Read in the River House Main Lodge great room or on the Vivian Park riverbank, and at the ranch by the brick fireplace or under the timber pergola.',
  },
};

const HOUSE_INTRO: Record<AlmanacHouse, string> = {
  river: 'A fireside almanac for the canyon floor at historic Vivian Park.',
  ranch: 'A fireside almanac for the foothills facing Mount Timpanogos and Utah Valley.',
  lindon: 'A fireside almanac to read from the valley, looking up at the Wasatch.',
  together: 'A shared fireside almanac for the canyon house and the foothill ranch.',
};

const AMENITY_PHRASES: Record<AlmanacHouse, readonly string[]> = {
  river: ['fenced yard', 'fenced lawn', 'stone fireplace', 'covered front porch', 'timber pergola', 'detached casita', 'pergola', 'casita'],
  ranch: [
    'barrel sauna',
    'sauna',
    'riverfront',
    'river frontage',
    'ev chargers',
    'ev charger',
    'electric vehicle charger',
    'main lodge',
    'stone fireplace',
    'covered front porch',
    'recreation wing',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'timber pergola',
    'pergola',
    'riverfront',
    'river frontage',
    'ev chargers',
    'ev charger',
    'electric vehicle charger',
    'main lodge',
    'detached casita',
    'casita',
    'recreation wing',
  ],
  together: ['lindon house', 'lindon', 'stone fireplace', 'covered front porch', 'barrel sauna', 'sauna', 'riverfront', 'river frontage', 'ev chargers', 'ev charger'],
};

export function googleMapsSearch(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export const ALMANAC_CHAPTERS: readonly AlmanacChapter[] = CHAPTER_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: googleMapsSearch(seed.mapsQuery),
}));

const CHAPTER_IDS = new Set(ALMANAC_CHAPTERS.map((chapter) => chapter.id));

export function isAlmanacHouse(value: unknown): value is AlmanacHouse {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

export function resolveAlmanacHouse(value: unknown): AlmanacHouse {
  return isAlmanacHouse(value) ? value : 'together';
}

export function isAlmanacTopic(value: unknown): value is AlmanacTopic {
  return typeof value === 'string' && (ALMANAC_TOPIC_FILTERS as readonly string[]).includes(value);
}

export function resolveAlmanacTopic(value: unknown): AlmanacTopic {
  return isAlmanacTopic(value) ? value : 'all';
}

export function isAlmanacAudience(value: unknown): value is AlmanacAudience {
  return typeof value === 'string' && (ALMANAC_AUDIENCES as readonly string[]).includes(value);
}

export function resolveAlmanacAudience(value: unknown): AlmanacAudience {
  return isAlmanacAudience(value) ? value : 'fireside_all_ages';
}

export function almanacStorageKey(house: AlmanacHouse): string {
  return `${ALMANAC_STORAGE_PREFIX}:${house}`;
}

export function almanacIntro(house: AlmanacHouse): string {
  return HOUSE_INTRO[resolveAlmanacHouse(house)];
}

export function readingSpot(house: unknown): ReadingSpot {
  return READING_SPOTS[resolveAlmanacHouse(house)];
}

export function chaptersFor(topic: unknown): AlmanacChapter[] {
  const resolved = resolveAlmanacTopic(topic);
  if (resolved === 'all') return [...ALMANAC_CHAPTERS];
  return ALMANAC_CHAPTERS.filter((chapter) => chapter.topic === resolved);
}

export function chapterById(id: string): AlmanacChapter | undefined {
  return ALMANAC_CHAPTERS.find((chapter) => chapter.id === id);
}

export function audiencePrompt(chapter: AlmanacChapter, audience: unknown): string {
  const mode = resolveAlmanacAudience(audience);
  if (mode === 'kids_story_prompts') return chapter.kidPrompt;
  if (mode === 'scenic_drive_notes') return chapter.driveCue;
  return chapter.summary;
}

export function topicMix(): TopicMixBar[] {
  const total = ALMANAC_CHAPTERS.length || 1;
  return ALMANAC_TOPICS.map((topic) => {
    const count = ALMANAC_CHAPTERS.filter((chapter) => chapter.topic === topic).length;
    return {
      topic,
      label: TOPIC_LABEL[topic],
      shortLabel: TOPIC_SHORT[topic],
      count,
      share: count / total,
    };
  });
}

export function topicMixLabel(rows: readonly TopicMixBar[] = topicMix()): string {
  const parts = rows.map((row) => `${row.shortLabel} ${row.count}`);
  return `${TOPIC_MIX_TITLE}. ${parts.join(', ')}.`;
}

export function emptyAlmanacMemory(house: unknown): AlmanacMemory {
  return {
    v: ALMANAC_STORAGE_VERSION,
    house: resolveAlmanacHouse(house),
    chapterIds: [],
    note: '',
  };
}

export function normalizeChapterIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!CHAPTER_IDS.has(id) || ids.includes(id)) continue;
    ids.push(id);
  }
  return ids;
}

function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
}

function phrasePattern(phrase: string): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped, 'gi');
}

export function scrubAlmanacNote(house: unknown, value: unknown, max = NOTE_LIMIT): string {
  const scope = resolveAlmanacHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max > 0 ? max : 0;
  let text = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const dollar = String.fromCharCode(36);
  const rules: RegExp[] = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\+\d{10,15}\b/g,
    /(?:\+\d{1,3}[\s.-]*)?(?:\(?\d{3}\)?[\s.-]*)\d{3}[\s.-]*\d{4}\b/g,
    new RegExp(`\\${dollar}\\s?\\d[\\d,]*(?:[.,]\\d{2})?`, 'g'),
    /\b\d[\d,]*(?:[.,]\d{2})?\s*(?:dollars|usd)\b/gi,
    /\busd\s*\d[\d,]*(?:[.,]\d{2})?\b/gi,
    new RegExp(`\\${dollar}`, 'g'),
    /\bdoor[-\s]*codes?\b(?:\s*(?:is|:|#)?\s*[A-Z0-9-]{2,16})?/gi,
    /\bwi-?fi\b(?:\s+pass(?:word|code))?(?:\s*(?:is|:))?\s*\S+/gi,
    /\bwi-?fi\b/gi,
    /\bpass(?:words?|codes?)\b(?:\s*(?:is|:)\s*\S+)?/gi,
    /\b(?:book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge)\b/gi,
    /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b/gi,
    /\bstar\s+ratings?\b/gi,
    /\brated\s+\d(?:\.\d{1,2})?\b/gi,
    /\brating\s+(?:of\s+)?\d(?:\.\d{1,2})?\b/gi,
  ];
  for (const rule of rules) text = text.replace(rule, ' ');
  const phrases = [...AMENITY_PHRASES[scope]].sort((a, b) => b.length - a.length);
  for (const phrase of phrases) text = text.replace(phrasePattern(phrase), ' ');
  const cleaned = cleanSpaces(text);
  if (limit === 0) return '';
  return cleaned.slice(0, limit).trim();
}

export function toggleAlmanacBookmark(memory: AlmanacMemory, id: string): AlmanacMemory {
  const house = resolveAlmanacHouse(memory?.house);
  const current = normalizeChapterIds(memory?.chapterIds);
  if (!CHAPTER_IDS.has(id)) {
    return { v: ALMANAC_STORAGE_VERSION, house, chapterIds: current, note: scrubAlmanacNote(house, memory?.note) };
  }
  const chapterIds = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  return {
    v: ALMANAC_STORAGE_VERSION,
    house,
    chapterIds,
    note: scrubAlmanacNote(house, memory?.note),
  };
}

export function savedChapters(ids: readonly string[] | null | undefined): AlmanacChapter[] {
  const wanted = new Set(normalizeChapterIds(ids));
  return ALMANAC_CHAPTERS.filter((chapter) => wanted.has(chapter.id));
}

export function firesideSheet(input?: {
  house?: unknown;
  topic?: unknown;
  audience?: unknown;
  chapterIds?: readonly string[] | null;
  note?: unknown;
}): FiresideSheet {
  const house = resolveAlmanacHouse(input?.house);
  const topic = resolveAlmanacTopic(input?.topic);
  const audience = resolveAlmanacAudience(input?.audience);
  const saved = savedChapters(input?.chapterIds);
  const note = scrubAlmanacNote(house, input?.note);
  const spot = readingSpot(house);
  const lines = [
    SHEET_TITLE,
    `House: ${ALMANAC_HOUSE_LABEL[house]}`,
    almanacIntro(house),
    `Nook: ${spot.place}`,
    spot.detail,
    `Topic on screen: ${TOPIC_LABEL[topic]}`,
    `Mode: ${AUDIENCE_LABEL[audience]}`,
    '',
    ALMANAC_HONESTY,
    '',
    'Saved for tonight',
  ];
  if (saved.length === 0) {
    lines.push('None saved for tonight yet.');
  } else {
    for (const chapter of saved) {
      lines.push(
        `- ${chapter.title}`,
        `  Fireside: ${chapter.summary}`,
        `  Kids: ${chapter.kidPrompt}`,
        `  Drive: ${chapter.driveCue}`,
        `  Map: ${chapter.mapsUrl}`,
      );
    }
  }
  lines.push('', 'Group memory', note || 'None yet.', '', 'Saved chapters stay on this sheet when the topic filter changes.');
  return {
    title: SHEET_TITLE,
    house,
    houseLabel: ALMANAC_HOUSE_LABEL[house],
    topic,
    audience,
    saved,
    note,
    text: lines.join('\n'),
  };
}

export function loadAlmanacMemory(storage: AlmanacStorage | null | undefined, house: unknown): AlmanacMemory {
  const scope = resolveAlmanacHouse(house);
  const fallback = emptyAlmanacMemory(scope);
  if (!storage) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(almanacStorageKey(scope));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_ALMANAC_STORAGE_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== ALMANAC_STORAGE_VERSION || record.house !== scope) return fallback;
    return {
      v: ALMANAC_STORAGE_VERSION,
      house: scope,
      chapterIds: normalizeChapterIds(record.chapterIds),
      note: scrubAlmanacNote(scope, record.note),
    };
  } catch {
    return fallback;
  }
}

export function saveAlmanacMemory(storage: AlmanacStorage | null | undefined, memory: AlmanacMemory): void {
  if (!storage || !isAlmanacHouse(memory?.house)) return;
  const house = memory.house;
  const payload = JSON.stringify({
    v: ALMANAC_STORAGE_VERSION,
    house,
    chapterIds: normalizeChapterIds(memory.chapterIds),
    note: scrubAlmanacNote(house, memory.note),
  });
  if (payload.length > MAX_ALMANAC_STORAGE_CHARS) return;
  try {
    storage.setItem(almanacStorageKey(house), payload);
  } catch {
    // The card on screen still works when storage is blocked or full.
  }
}

export function resetAlmanacBookmarks(storage: AlmanacStorage | null | undefined, house: unknown): AlmanacMemory {
  const current = loadAlmanacMemory(storage, house);
  const next: AlmanacMemory = { ...current, chapterIds: [] };
  saveAlmanacMemory(storage, next);
  return next;
}
