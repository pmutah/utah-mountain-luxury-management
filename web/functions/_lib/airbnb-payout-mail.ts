import { getValidGmailToken } from './gmail-store';
import { parseAirbnbPayoutNotice, type PayoutInputResult } from './channel-payout-input';
import type { SettingsEnv } from './kv';

type MailPart = { mimeType?: string; body?: { data?: string }; parts?: MailPart[] };
type MailPayload = MailPart & { headers?: Array<{ name?: string; value?: string }> };

function plainText(part: MailPart): string | undefined {
  if (part.mimeType === 'text/plain' && part.body?.data) {
    const data = atob(part.body.data.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(data, (character) => character.charCodeAt(0)));
  }
  for (const child of part.parts ?? []) {
    const text = plainText(child);
    if (text) return text;
  }
}

export async function readAirbnbPayoutMail(env: SettingsEnv, today: string): Promise<PayoutInputResult> {
  const credentials = await getValidGmailToken(env);
  if (!credentials?.accessToken) throw new Error('No Gmail mailbox is connected. Import Airbnb’s Paid CSV instead.');
  const base = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
  async function get<T>(url: string): Promise<T> {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${credentials!.accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Gmail could not read payout notices (${response.status}). Import Airbnb’s Paid CSV instead.`);
    return response.json() as Promise<T>;
  }

  const result: PayoutInputResult = { lines: [], skipped: 0, errors: [] };
  const query = 'from:automated@airbnb.com subject:"We sent a payout" newer_than:90d';
  const params = new URLSearchParams({ q: query, maxResults: '20' });
  const page = await get<{ messages?: Array<{ id: string }>; nextPageToken?: string }>(`${base}?${params}`);
  const ids = page.messages ?? [];
  for (let offset = 0; offset < ids.length; offset += 5) {
    const batch = await Promise.all(ids.slice(offset, offset + 5).map(async ({ id }) => {
      const detail = await get<{ payload?: MailPayload; internalDate?: string }>(`${base}/${encodeURIComponent(id)}?format=full`);
      const payload = detail.payload;
      const authenticated = payload?.headers?.some(({ name, value }) =>
        name?.toLowerCase() === 'authentication-results' &&
        /^mx\.google\.com;/i.test(value?.trim() ?? '') &&
        /\bdmarc=pass\b[^;]*\bheader\.from=airbnb\.com\b/i.test(value ?? ''),
      );
      const text = authenticated && payload ? plainText(payload) : undefined;
      const stamp = Number(detail.internalDate);
      const messageDate = Number.isFinite(stamp) && stamp > 0 ? new Date(stamp).toISOString().slice(0, 10) : undefined;
      return text ? parseAirbnbPayoutNotice(text, today, messageDate) : null;
    }));
    for (const parsed of batch) {
      if (!parsed) {
        result.skipped++;
        continue;
      }
      result.lines.push(...parsed.lines);
      result.skipped += parsed.skipped;
      result.errors.push(...parsed.errors);
    }
  }
  if (page.nextPageToken) result.errors.push('Older Airbnb notices were not checked. Use the Paid CSV to import historical payouts.');
  return result;
}
