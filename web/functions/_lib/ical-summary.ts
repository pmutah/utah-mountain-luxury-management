/** Parse Hospitable / OTA titles from iCal SUMMARY / DESCRIPTION fields. */
import { payoutPlatform } from '../../src/lib/channel-payout';

export function channelFromText(text?: string): string | undefined {
  if (!text) return undefined;
  if (/airbnb/i.test(text)) return 'Airbnb';
  if (/vrbo|homeaway/i.test(text)) return 'VRBO';
  if (/booking\.com/i.test(text)) return 'Booking.com';
  return undefined;
}

export function parseIcalSummary(
  summary?: string,
  description?: string,
): {
  guestName: string;
  source: string;
  blocked: boolean;
} {
  const raw = (summary ?? 'Guest').trim();
  const blocked = /\b(blocked|unavailable|not available|owner block)\b/i.test(raw);

  const source =
    channelFromText(raw) ?? channelFromText(description) ?? 'Hospitable';

  let guestName = raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(reserved|booking|blocked|unavailable)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!guestName || /^guest$/i.test(guestName)) {
    guestName = blocked ? 'Blocked' : 'Guest';
  }

  return { guestName, source, blocked };
}

function isExplicitChannel(source: string | undefined): source is string {
  return Boolean(source && source !== 'Hospitable' && source !== 'Calendar' && source !== 'Direct');
}

export function resolveIcalSource(
  summary?: string,
  description?: string,
  existing?: string,
  seedSource?: string,
): string {
  // A channel already saved on the row (PATCH / KV) wins over iCal text and seed defaults.
  if (isExplicitChannel(existing)) return existing;
  const fromText = channelFromText(summary) ?? channelFromText(description);
  if (fromText) return fromText;
  if (isExplicitChannel(seedSource)) return seedSource;
  return existing || seedSource || 'Hospitable';
}

/** Some feeds provide a labelled booking ID or Airbnb's reservation detail URL. An iCal UID is not a booking ID. */
export function icalConfirmationCode(summary: string | undefined, description: string | undefined, source: string): string | undefined {
  const platform = payoutPlatform(source);
  if (!platform) return;
  const text = `${summary ?? ''}\n${description ?? ''}`;
  const pattern = platform === 'airbnb' ? /^HM[A-Z0-9]{7,8}$/i : /^(?:HA-[A-Z0-9]{6,12}|\d{8,20})$/i;
  const codes = new Set(
    [...text.matchAll(/\b(?:confirmation (?:code|number)|reservation (?:code|id))\s*[:#]\s*([A-Z0-9-]+)\b/gi)]
      .map((match) => match[1]!.toUpperCase()).filter((value) => pattern.test(value)),
  );
  if (platform === 'airbnb') {
    for (const match of text.matchAll(/https:\/\/(?:www\.)?airbnb\.com\/hosting\/reservations\/details\/(HM[A-Z0-9]{7,8})\b/gi)) {
      codes.add(match[1]!.toUpperCase());
    }
  }
  if (codes.size === 1) return codes.values().next().value;
}
