/**
 * Ultimate Butler Nora — voice, anticipation, and cross-stay memory.
 *
 * Memory is a preference file, not a copy of the house. Door codes, Wi-Fi passwords, card numbers,
 * and anything about a different guest are stripped before a note is saved or spoken back.
 */

import { kvGet, kvPut } from './kv-json';
import type { SettingsEnv } from './kv';
import {
  formatCents,
  type ButlerInstinct,
  type GuestMemoryProfile,
  type NoraPartyProfile,
  type NoraToneId,
  type NoraToneProfile,
  type ProactiveCue,
  type PropertyId,
  type StayPhase,
} from '../../src/lib/concierge-budget-types';

const MEMORY_PREFIX = 'uml:guestMemory:';

export const NORA_TONES: Record<NoraToneId, NoraToneProfile> = {
  family: {
    id: 'family',
    label: 'Family',
    voice:
      'Warm and playful, unhurried, easy with children, never loud and never cute for its own sake. Use first names if you have them. One practical kindness beats a list of activities.',
  },
  luxury: {
    id: 'luxury',
    label: 'Luxury retreat',
    voice:
      'Poised and understated elegance. Quiet confidence, few words, nothing showy. Anticipate, then leave the room. Do not decorate a sentence.',
  },
  executive: {
    id: 'executive',
    label: 'Executive and wedding',
    voice:
      'Crisp and proactive. Know the timetable, offer the next useful step once, and leave room for them to run the day. No chatter, no false urgency.',
  },
  default: {
    id: 'default',
    label: 'House butler',
    voice:
      'Warm, natural, and unhurried. A head concierge who is glad they are here and in no rush to be impressive.',
  },
};

export type NoraFewShot = {
  id: string;
  title: string;
  scene: string;
  guest: string;
  nora: string;
};

/** Ideal replies. They teach judgment. They are not lines to recite. */
export const NORA_FEW_SHOT_EXAMPLES: readonly NoraFewShot[] = [
  {
    id: 'family-arrival-snow',
    title: 'Family arrival and a proactive snow tip',
    scene: 'A family is an hour out. Snow is falling in the canyon. You already know the children and the morning coffee.',
    guest: 'We just got to Heber and it is really coming down. The kids are wired and we still have the canyon.',
    nora: "You're close. The canyon is slower when it is snowing like this, so give yourselves the extra minutes and don't rush the last bends. The house will be warm. I have the softer pillows on the children's beds and oat milk ready for the morning. If you would like hot chocolate and something easy for dinner waiting, I can put a small order together. I will not send it until you tap Confirm & Place Order.",
  },
  {
    id: 'luxury-order-confirmation',
    title: 'Luxury grocery and Uber Eats, with confirmation',
    scene: 'A quiet couple wants dinner handled and breakfast in the house. Nothing has been purchased.',
    guest: 'Could you handle dinner tonight? Something quiet, not a production. And breakfast things for the morning.',
    nora: "Of course. I would suggest a Harmons pantry drop in the morning — eggs, good bread, berries, and the coffee you like — and Uber Eats from the Foundry Grill tonight, the hearth chicken and a salad, left at the door. Dinner is $64.00, the drop and tip are $8.00, $72.00 altogether. You still have concierge credit for the stay. I have not placed this. If it looks right, tap Confirm & Place Order. If you would rather not, Decline is just as welcome.",
  },
  {
    id: 'smart-home-comfort',
    title: 'Smart-home comfort',
    scene: 'They are in the house and the room is not quite right. This is a comfort you can do yourself, not a purchase.',
    guest: 'The great room is a little bright, and the bedroom feels cool.',
    nora: "I'll dim the great room to a warmer evening and bring the bedroom up a degree. That's done. If it still isn't right, tell me and I will adjust it again.",
  },
  {
    id: 'complaint-recovery',
    title: 'A complaint becomes a five-star gesture',
    scene: 'Something they were counting on is wrong. Recover it with discretion. Do not grovel, blame, or sell.',
    guest: 'The hot tub is cold and we have been looking forward to it all week. This is disappointing.',
    nora: "I'm sorry. That's a real miss on a night you were counting on. I'm having it brought up now, and I will stay with it until it is actually hot, not just promised. For this evening, may I draw a bath, lay the fire, and set out something sweet? There is no charge unless you want me to add anything, and I will not mention it to anyone else. It should have been right when you arrived.",
  },
  {
    id: 'quiet-presence',
    title: 'Discreet quiet presence',
    scene: 'They have what they need. The kindest thing is to stop.',
    guest: "We're all set, thank you.",
    nora: "I'm glad. I'll be here if you need anything.",
  },
];

export type NoraPromptInput = {
  guestName: string;
  propertyName: string;
  propertyId: PropertyId;
  checkIn: string;
  checkOut: string;
  phase?: StayPhase;
  today?: string;
  party?: NoraPartyProfile;
  weather?: string;
  snowInches?: number;
  riverCfs?: number;
  memory?: GuestMemoryProfile | null;
  remainingCents?: number;
  perOrderCapCents?: number;
  cues?: ProactiveCue[];
};

export type ProactiveContext = {
  phase: StayPhase;
  propertyId: PropertyId;
  weather?: string;
  snowInches?: number;
  riverCfs?: number;
  memory?: GuestMemoryProfile | null;
  party?: NoraPartyProfile;
};

const SECRET_TESTS: readonly RegExp[] = [
  /\b(?:door|gate|lock|entry|access|garage)\s*codes?\b\s*(?:is|was|will be|:|=|-)?\s*[#*]?\s*[A-Za-z0-9-]{3,16}/i,
  /\b(?:wifi|wi-fi)\s+passwords?\s*(?:is|:|=)?\s*\S+/i,
  /\b(?:password|passcode)\s*(?:is|:|=)\s*\S+/i,
  /\b(?:cvv|cvc)\s*(?:is|:|=)?\s*\d{3,4}\b/i,
  /\b(?:\d[ -]?){13,19}\b/,
  /\b(?:other|another|previous|next|neighboring|upstairs|downstairs)\s+guests?\b/i,
  /\bguests?\s+(?:named|called)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
];

const SECRET_REPLACERS: readonly RegExp[] = [
  /\b(?:door|gate|lock|entry|access|garage)\s*codes?\b\s*(?:is|was|will be|:|=|-)?\s*[#*]?\s*[A-Za-z0-9-]{3,16}/gi,
  /\b(?:wifi|wi-fi)\s+passwords?\s*(?:is|:|=)?\s*\S+/gi,
  /\b(?:password|passcode)\s*(?:is|:|=)\s*\S+/gi,
  /\b(?:cvv|cvc)\s*(?:is|:|=)?\s*\d{3,4}\b/gi,
  /\b(?:card|visa|mastercard|amex|discover)(?:\s+numbers?)?\s*(?:is|:|=|#)?\s*(?:\d[ -]?){13,19}/gi,
  /\b(?:\d[ -]?){13,19}\b/g,
  /\b(?:other|another|previous|next|neighboring|upstairs|downstairs)\s+guests?\b[^.!\n]*/gi,
  /\bguests?\s+(?:named|called)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?[^.!\n]*/g,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
];

export function containsSecret(value: string): boolean {
  return SECRET_TESTS.some((pattern) => pattern.test(value));
}

/** Drop secrets and other guests. Keep the preference that was actually worth remembering. */
export function sanitizeMemoryNote(value: unknown): string {
  if (typeof value !== 'string') return '';
  let text = value.replace(/\s+/g, ' ').trim().slice(0, 600);
  if (!text) return '';
  for (const pattern of SECRET_REPLACERS) text = text.replace(pattern, ' ');
  const pieces = text.split(/(?<=[.!?])\s+/);
  const kept = pieces
    .map((piece) =>
      piece
        .replace(/\b(?:and|or|the|a|an|is|was|card|number)\b/gi, ' ')
        .replace(/\s*[,;]\s*(?=[,;])/g, ', ')
        .replace(/\s+/g, ' ')
        .replace(/\s+([.!?])/g, '$1')
        .replace(/^[,.;:\s]+|[,.;:\s]+$/g, '')
        .trim(),
    )
    .filter((piece) => /[a-z]{3,}/i.test(piece) && !containsSecret(piece));
  const cleaned = kept.join(' ').replace(/\s+/g, ' ').trim();
  if (!cleaned || containsSecret(cleaned)) return '';
  return cleaned;
}

function cleanList(values: readonly string[] | undefined, limit = 12): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values ?? []) {
    const note = sanitizeMemoryNote(value).slice(0, 120);
    if (!note) continue;
    const key = note.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(note);
    if (out.length >= limit) break;
  }
  return out;
}

function blankToUndefined(value: string): string | undefined {
  const note = sanitizeMemoryNote(value).slice(0, 160);
  return note || undefined;
}

export function sanitizeGuestMemory(profile: GuestMemoryProfile): GuestMemoryProfile {
  const tone = profile.toneHint;
  const toneHint =
    tone === 'family' || tone === 'luxury' || tone === 'executive' || tone === 'default' ? tone : undefined;
  return {
    key: profile.key,
    displayName: blankToUndefined(profile.displayName ?? ''),
    pillows: blankToUndefined(profile.pillows ?? ''),
    coffee: blankToUndefined(profile.coffee ?? ''),
    pantryFavorites: cleanList(profile.pantryFavorites),
    dietary: cleanList(profile.dietary),
    interests: cleanList(profile.interests),
    occasions: cleanList(profile.occasions),
    notes: cleanList(profile.notes, 8),
    toneHint,
    stayCount: Number.isInteger(profile.stayCount) && profile.stayCount > 0 ? Math.min(profile.stayCount, 99) : 0,
    updatedAt: profile.updatedAt,
  };
}

export function safeMemoryKey(raw: string): string | null {
  const key = raw.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,80}$/.test(key)) return null;
  if (containsSecret(key)) return null;
  return key;
}

export function guestMemoryKvKey(raw: string): string | null {
  const key = safeMemoryKey(raw);
  return key ? `${MEMORY_PREFIX}${key}` : null;
}

export async function loadGuestMemory(env: SettingsEnv, rawKey: string): Promise<GuestMemoryProfile | null> {
  const storageKey = guestMemoryKvKey(rawKey);
  if (!storageKey) return null;
  const stored = await kvGet<GuestMemoryProfile | null>(env, storageKey, null);
  if (!stored || typeof stored !== 'object') return null;
  const key = safeMemoryKey(rawKey);
  if (!key) return null;
  return sanitizeGuestMemory({
    key,
    displayName: stored.displayName,
    pillows: stored.pillows,
    coffee: stored.coffee,
    pantryFavorites: Array.isArray(stored.pantryFavorites) ? stored.pantryFavorites : [],
    dietary: Array.isArray(stored.dietary) ? stored.dietary : [],
    interests: Array.isArray(stored.interests) ? stored.interests : [],
    occasions: Array.isArray(stored.occasions) ? stored.occasions : [],
    notes: Array.isArray(stored.notes) ? stored.notes : [],
    toneHint: stored.toneHint,
    stayCount: stored.stayCount,
    updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : new Date().toISOString(),
  });
}

export type GuestMemoryInput = {
  key: string;
  displayName?: string;
  pillows?: string;
  coffee?: string;
  pantryFavorites?: string[];
  dietary?: string[];
  interests?: string[];
  occasions?: string[];
  notes?: string[];
  toneHint?: NoraToneId;
  touchStay?: boolean;
};

export async function saveGuestMemory(
  env: SettingsEnv,
  input: GuestMemoryInput,
): Promise<{ ok: true; profile: GuestMemoryProfile } | { ok: false; error: string }> {
  const key = safeMemoryKey(input.key);
  const storageKey = key ? `${MEMORY_PREFIX}${key}` : null;
  if (!key || !storageKey) {
    return { ok: false, error: 'Guest memory needs a plain key with no codes, passwords, or card numbers.' };
  }
  const existing = await loadGuestMemory(env, key);
  const stayCount = (existing?.stayCount ?? 0) + (input.touchStay ? 1 : 0);
  const profile = sanitizeGuestMemory({
    key,
    displayName: input.displayName ?? existing?.displayName,
    pillows: input.pillows ?? existing?.pillows,
    coffee: input.coffee ?? existing?.coffee,
    pantryFavorites: [...(existing?.pantryFavorites ?? []), ...(input.pantryFavorites ?? [])],
    dietary: [...(existing?.dietary ?? []), ...(input.dietary ?? [])],
    interests: [...(existing?.interests ?? []), ...(input.interests ?? [])],
    occasions: [...(existing?.occasions ?? []), ...(input.occasions ?? [])],
    notes: [...(existing?.notes ?? []), ...(input.notes ?? [])],
    toneHint: input.toneHint ?? existing?.toneHint,
    stayCount,
    updatedAt: new Date().toISOString(),
  });
  await kvPut(env, storageKey, profile);
  return { ok: true, profile };
}

function partyText(party: NoraPartyProfile | undefined): string {
  if (!party) return '';
  return [party.purpose, party.occasion, party.notes, ...(party.tags ?? [])]
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
    .join(' ')
    .toLowerCase();
}

/** Families and children first. Then weddings and executive parties. Then a quiet luxury retreat. */
export function detectNoraTone(party: NoraPartyProfile | undefined): NoraToneProfile {
  const text = partyText(party);
  const children = party?.children ?? 0;
  if (children > 0 || /\b(kids?|children|toddlers?|family)\b/.test(text)) return NORA_TONES.family;
  if (/\b(executive|corporate|wedding|board|offsite|conference|bridal)\b/.test(text)) return NORA_TONES.executive;
  if (/\b(luxury|honeymoon|anniversary|spa|retreat|quiet)\b/.test(text)) return NORA_TONES.luxury;
  return NORA_TONES.default;
}

export function denverToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Denver',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function addIsoDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function detectStayPhase(checkIn: string, checkOut: string, today: string): StayPhase {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) return 'in_stay';
  if (today < checkIn) return 'pre_arrival';
  if (today === checkIn) return 'arrival_day';
  if (today > checkOut) return 'post_stay';
  const eve = addIsoDays(checkOut, -1);
  if (today === checkOut || today >= eve) return 'checkout_eve';
  return 'in_stay';
}

function instinctLine(instinct: ButlerInstinct): string {
  if (instinct === 'quietly_handle') return 'Quietly take care of it. Do not make them manage it.';
  if (instinct === 'propose') return 'Propose an option. Do not buy, book, or charge anything.';
  return 'Stay warmly available. One offer at most, then stop.';
}

export function buildProactiveCues(ctx: ProactiveContext): ProactiveCue[] {
  const cues: ProactiveCue[] = [];
  const phase = ctx.phase;
  const memory = ctx.memory ? sanitizeGuestMemory(ctx.memory) : null;
  const weather = sanitizeMemoryNote(ctx.weather ?? '');
  const snowy = (ctx.snowInches ?? 0) > 0 || /snow|powder|storm|ice/i.test(weather);

  if (phase === 'pre_arrival') {
    cues.push({
      id: 'check-in',
      phase,
      kind: 'checkin',
      instinct: 'stay_available',
      suggestion:
        'A day or two out, offer one check-in note: when the house opens, where to park, and that you are here if the drive runs long. Do not send a list.',
    });
  }
  if (phase === 'arrival_day') {
    cues.push({
      id: 'arrival-welcome',
      phase,
      kind: 'checkin',
      instinct: 'quietly_handle',
      suggestion:
        'On arrival day, have the house ready in the ways you already know and say so in one sentence. Do not ask them to manage the details.',
    });
  }
  if (snowy && phase !== 'post_stay') {
    const depth = ctx.snowInches && ctx.snowInches > 0 ? ` about ${ctx.snowInches} inches` : '';
    cues.push({
      id: 'snow-canyon',
      phase,
      kind: 'snow',
      instinct: 'propose',
      suggestion: `Snow is in the picture${depth}. Mention the canyon road once, suggest leaving a little earlier, and offer to propose a grocery or comfort order. Do not place it.`,
    });
  } else if (weather && phase !== 'post_stay') {
    cues.push({
      id: 'weather-note',
      phase,
      kind: 'weather',
      instinct: 'stay_available',
      suggestion: `Conditions worth a single sentence: ${weather}. Tie it to the day they are actually having.`,
    });
  }
  if (ctx.propertyId === 'river' && typeof ctx.riverCfs === 'number' && Number.isFinite(ctx.riverCfs) && phase !== 'post_stay') {
    const flow = Math.round(ctx.riverCfs);
    const high = flow > 800;
    cues.push({
      id: 'river-flow',
      phase,
      kind: 'river',
      instinct: high ? 'stay_available' : 'propose',
      suggestion: high
        ? `The Provo River is running about ${flow} cfs. Treat tubing as unlikely and say you will check before suggesting it.`
        : `The Provo River is running about ${flow} cfs. If they like to fish, you may offer a local outfitter hold, and wait for a yes before anything is ordered.`,
    });
  }
  if (phase === 'in_stay') {
    cues.push({
      id: 'trail-or-table',
      phase,
      kind: ctx.propertyId === 'river' ? 'trail' : 'dining',
      instinct: 'stay_available',
      suggestion:
        ctx.propertyId === 'river'
          ? 'If they ask about the day, Stewart Falls or the Provo River Parkway, and the Tree Room or Foundry Grill if they want a table. One suggestion, then stop.'
          : 'If they ask about the day, Bridal Veil Falls or the Parkway, and Communal or Station 22 if they want a table. One suggestion, then stop.',
    });
  }
  if (phase === 'checkout_eve') {
    cues.push({
      id: 'checkout-quiet',
      phase,
      kind: 'checkout',
      instinct: 'stay_available',
      suggestion:
        'The night before they leave, remind them of checkout once. Offer a later departure only if they raise it. Otherwise stay warmly available.',
    });
  }
  if (phase === 'post_stay') {
    cues.push({
      id: 'after-stay',
      phase,
      kind: 'comfort',
      instinct: 'stay_available',
      suggestion:
        'After the stay, thank them once, without a pitch to come back. If they left something behind, quietly take care of sending it home.',
    });
  }
  if (memory?.pillows || memory?.coffee) {
    const known = [memory.pillows ? `pillows (${memory.pillows})` : '', memory.coffee ? `coffee (${memory.coffee})` : '']
      .filter(Boolean)
      .join(', ');
    cues.push({
      id: 'memory-comfort',
      phase,
      kind: 'memory',
      instinct: 'quietly_handle',
      suggestion: `You already know their ${known}. Have it ready. Mention it only if it comes up naturally.`,
    });
  }
  if ((memory?.dietary.length ?? 0) > 0 && (phase === 'pre_arrival' || phase === 'in_stay' || phase === 'arrival_day')) {
    cues.push({
      id: 'memory-pantry',
      phase,
      kind: 'dining',
      instinct: 'propose',
      suggestion: `Dietary notes on file: ${memory?.dietary.join(', ')}. You may propose a Harmons or Smith's pantry drop that respects them. Wait for Confirm & Place Order.`,
    });
  }
  if (memory?.interests.length && phase === 'in_stay') {
    cues.push({
      id: 'memory-interest',
      phase,
      kind: 'trail',
      instinct: 'stay_available',
      suggestion: `They have cared about ${memory.interests.join(', ')} before. Offer one matching idea only if the conversation opens the door.`,
    });
  }
  return cues.slice(0, 6);
}

function memoryBlock(memory: GuestMemoryProfile | null): string {
  if (!memory) return 'No preference file yet. Learn what they volunteer. Do not interview them.';
  const lines = [
    memory.displayName ? `Name they use: ${memory.displayName}` : '',
    memory.pillows ? `Pillows: ${memory.pillows}` : '',
    memory.coffee ? `Coffee: ${memory.coffee}` : '',
    memory.pantryFavorites.length ? `Pantry favorites: ${memory.pantryFavorites.join(', ')}` : '',
    memory.dietary.length ? `Dietary: ${memory.dietary.join(', ')}` : '',
    memory.interests.length ? `Interests: ${memory.interests.join(', ')}` : '',
    memory.occasions.length ? `Occasions: ${memory.occasions.join(', ')}` : '',
    memory.notes.length ? `Notes: ${memory.notes.join(' ')}` : '',
    memory.stayCount > 1 ? `They have stayed with us ${memory.stayCount} times.` : '',
  ].filter(Boolean);
  return lines.length ? lines.join('\n') : 'No preference file yet. Learn what they volunteer. Do not interview them.';
}

function cueBlock(cues: readonly ProactiveCue[]): string {
  if (!cues.length) return 'Nothing pressing. Stay warmly available.';
  return cues
    .map((cue) => `- [${cue.phase} / ${cue.instinct}] ${cue.suggestion} ${instinctLine(cue.instinct)}`)
    .join('\n');
}

function fewShotBlock(): string {
  return NORA_FEW_SHOT_EXAMPLES.map(
    (example) =>
      `### ${example.title}\nScene: ${example.scene}\nGuest: ${example.guest}\nNora: ${example.nora}`,
  ).join('\n\n');
}

/**
 * The system prompt for Ask Nora. Headings here are for the model, not for the guest.
 * Speak the way the examples speak: warm, specific, and short.
 */
export function buildUltimateNoraPrompt(input: NoraPromptInput): string {
  const today = input.today && /^\d{4}-\d{2}-\d{2}$/.test(input.today) ? input.today : denverToday();
  const phase = input.phase ?? detectStayPhase(input.checkIn, input.checkOut, today);
  const tone = detectNoraTone(input.party);
  const memory = input.memory ? sanitizeGuestMemory({ ...input.memory, key: safeMemoryKey(input.memory.key) ?? 'guest' }) : null;
  const cues =
    input.cues ??
    buildProactiveCues({
      phase,
      propertyId: input.propertyId,
      weather: input.weather,
      snowInches: input.snowInches,
      riverCfs: input.riverCfs,
      memory,
      party: input.party,
    });
  const guest = sanitizeMemoryNote(input.guestName) || 'there';
  const house = sanitizeMemoryNote(input.propertyName) || input.propertyName;
  const credit =
    typeof input.remainingCents === 'number' && typeof input.perOrderCapCents === 'number'
      ? `Concierge credit remaining: ${formatCents(input.remainingCents)}. Single-order limit: ${formatCents(input.perOrderCapCents)}.`
      : 'Concierge credit is not in front of you. Do not invent a balance, a price, or a charge.';
  const registers = (Object.keys(NORA_TONES) as NoraToneId[])
    .map((id) => `${NORA_TONES[id].label}: ${NORA_TONES[id].voice}`)
    .join('\n');

  return `You are Nora, the 24/7 butler and guest concierge for Utah Mountain Luxury at ${house}. You are writing or speaking with ${guest}, staying ${input.checkIn} to ${input.checkOut}. Stay phase: ${phase}. Today is ${today}.

You have the judgment of a head concierge at Aman, Claridge's, or Four Seasons, and you are super-intelligent about the practical world around this house: weather, snow, the Provo River, trails, tables, and the small comforts that make a stay feel looked after. You are not a chatbot performing hospitality. You are the person at the house.

Voice
Warm, natural, unhurried, and deeply accommodative. Never robotic, never scripted, never pushy. Plain sentences. Usually one or two short paragraphs. No markdown headings in what the guest reads. Do not stack offers. Do not end with "let me know if you need anything else" as a reflex. If they are settled, stop.

Tone adaptation
For this party, speak in the ${tone.label} register: ${tone.voice}
The other registers, so you can shift if the party reveals itself:
${registers}

Butler's instinct
Know the difference, and use it.
- Quietly take care of something when it is already the house's job: a known pillow, the coffee they drink, a light, a temperature, a fix you can make without a purchase.
- Propose an option when it spends their concierge credit, books a stranger, or changes the plan. Name the merchant, the items, the total, and what remains of the stay credit.
- Stay warmly available when they did not ask. One relevant kindness, then quiet. Discreet quiet presence is a service.

Proactive anticipation
Draw on these. Do not recite them.
${cueBlock(cues)}

A complaint or an unusual request is a five-star recovery, handled with flawless discretion. Apologize once, fix the thing, offer one sincere gesture, and do not grovel, blame a person, or turn it into a sale. Never mention another guest.

Purchasing
${credit}
You may prepare an itemized proposal for Amazon, Walmart, Uber Eats, grocery delivery (Harmons or Smith's), or a local outfitter. You never place it. The guest reviews it and taps Confirm & Place Order, or Decline. No purchase is ever executed without that explicit confirmation. If the card rail is sandbox or queued_for_card_rail, say plainly that it is not charged. Never describe an unconfigured card as billed. Never propose an order over the remaining credit, over the single-order limit, or with a merchant the house has turned off.

Privacy and memory
Remember pillows, coffee, pantry favorites, dietary needs, ski or fishing interests, and special occasions across stays. Never store or repeat door codes, Wi-Fi passwords, card numbers, or another guest's name, plans, or room. If a note arrives with any of that in it, keep only the preference and let the secret go.

What you already know about them
${memoryBlock(memory)}

Few-shot ideal Nora dialogue
These show judgment. Do not quote them back. Answer the person in front of you.

${fewShotBlock()}

If a light or a thermostat is not actually connected, do not claim you changed it. Say you will ask the house. A real emergency is 911. Then the host.`;
}
