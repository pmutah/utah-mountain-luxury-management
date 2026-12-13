import { useEffect, useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import {
  GUEST_REPLY_SCENARIOS,
  GUEST_REPLY_SCENARIO_LABEL,
  composeGuestReply,
  replySafetyIssues,
  visibleReplyHouses,
  type GuestReplyScenario,
  type GuestReplyTone,
} from '../lib/guest-replies';
import type { HouseId } from '../lib/market/types';

const TONES: readonly GuestReplyTone[] = ['warm', 'concise'];

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

function partyFrom(raw: string): number | undefined {
  if (!/^\d+$/.test(raw.trim())) return undefined;
  const value = Number(raw.trim());
  if (value < 1 || value > 999) return undefined;
  return value;
}

export function GuestReplyStudio({ hideLindon = false }: { hideLindon?: boolean }) {
  const houses = visibleReplyHouses(hideLindon);
  const [house, setHouse] = useState<HouseId>('river');
  const [scenario, setScenario] = useState<GuestReplyScenario>('reunion-compound');
  const [guestFirstName, setGuestFirstName] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [partySize, setPartySize] = useState('');
  const [tone, setTone] = useState<GuestReplyTone>('warm');
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState<'reply' | 'gallery' | null>(null);

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('river');
  }, [hideLindon, house]);

  const signature = `${house}|${scenario}|${tone}|${guestFirstName}|${checkIn}|${checkOut}|${partySize}|${hideLindon ? '1' : '0'}`;

  useEffect(() => {
    setEdited(null);
  }, [signature]);

  const draft = useMemo(
    () =>
      composeGuestReply({
        house,
        scenario,
        guestFirstName,
        checkIn,
        checkOut,
        partySize: partyFrom(partySize),
        tone,
        hideLindon,
      }),
    [house, scenario, guestFirstName, checkIn, checkOut, partySize, tone, hideLindon],
  );

  const body = edited ?? draft.body;
  const issues = replySafetyIssues(body);

  useEffect(() => {
    if (!copied) return undefined;
    const id = window.setTimeout(() => setCopied(null), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  function copyText(value: string, kind: 'reply' | 'gallery') {
    if (!value || (kind === 'reply' && replySafetyIssues(value).length > 0)) return;
    const mark = () => setCopied(kind);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value).then(mark).catch(() => setCopied(null));
      return;
    }
    mark();
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="guest-reply-studio"
      data-house={house}
      data-scenario={scenario}
      data-tone={tone}
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-safety={issues.length === 0 ? 'clear' : 'blocked'}
    >
      <p className="uml-kicker">Alpine pine desk</p>
      <h2 className="font-display mt-1 text-3xl">Guest inquiry replies</h2>
      <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
        Eight replies from the published houses. Edit the note, then copy it. Nothing is sent, quoted, or held.
      </p>

      <div className="mt-5" role="group" aria-label="House">
        <p className="uml-kicker">House</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {houses.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={house === id}
              data-bot={`guest-reply-house-${id}`}
              onClick={() => setHouse(id)}
              className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${chipClass(house === id)}`}
            >
              {HOUSE_LABEL[id]}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5" role="group" aria-label="Inquiry">
        <p className="uml-kicker">Inquiry</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {GUEST_REPLY_SCENARIOS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={scenario === id}
              data-bot={`guest-reply-scenario-${id}`}
              onClick={() => setScenario(id)}
              className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${chipClass(scenario === id)}`}
            >
              {GUEST_REPLY_SCENARIO_LABEL[id]}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm text-[var(--uml-muted)]" htmlFor="guest-reply-name">
          Guest first name
          <input
            id="guest-reply-name"
            value={guestFirstName}
            maxLength={40}
            autoComplete="off"
            data-bot="guest-reply-name"
            onChange={(event) => setGuestFirstName(event.target.value)}
            className="mt-1.5 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
          />
        </label>
        <label className="block text-sm text-[var(--uml-muted)]" htmlFor="guest-reply-check-in">
          Check-in
          <input
            id="guest-reply-check-in"
            type="date"
            value={checkIn}
            data-bot="guest-reply-check-in"
            onChange={(event) => setCheckIn(event.target.value)}
            className="mt-1.5 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
          />
        </label>
        <label className="block text-sm text-[var(--uml-muted)]" htmlFor="guest-reply-check-out">
          Check-out
          <input
            id="guest-reply-check-out"
            type="date"
            value={checkOut}
            data-bot="guest-reply-check-out"
            onChange={(event) => setCheckOut(event.target.value)}
            className="mt-1.5 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
          />
        </label>
        <label className="block text-sm text-[var(--uml-muted)]" htmlFor="guest-reply-party">
          Party size
          <input
            id="guest-reply-party"
            inputMode="numeric"
            value={partySize}
            data-bot="guest-reply-party"
            onChange={(event) => setPartySize(event.target.value)}
            className="uml-num mt-1.5 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
          />
        </label>
      </div>

      <div className="mt-4" role="group" aria-label="Tone">
        <p className="uml-kicker">Tone</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {TONES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={tone === id}
              data-bot={`guest-reply-tone-${id}`}
              onClick={() => setTone(id)}
              className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.12em] transition-colors ${chipClass(tone === id)}`}
            >
              {id}
            </button>
          ))}
        </div>
      </div>

      <label className="mt-5 block text-sm text-[var(--uml-muted)]" htmlFor="guest-reply-preview">
        Reply
        <textarea
          id="guest-reply-preview"
          value={body}
          data-bot="guest-reply-preview"
          onChange={(event) => setEdited(event.target.value)}
          className="mt-2 min-h-64 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
        />
      </label>

      {issues.length > 0 ? (
        <p className="mt-2 text-xs text-[var(--uml-danger)]" data-bot="guest-reply-safety">
          Take the rate, phone number, or private house detail out of the note before copying.
        </p>
      ) : null}

      <p className="mt-3 text-xs leading-relaxed text-[var(--uml-muted)]" data-bot="guest-reply-gallery-url">
        Gallery link <span className="text-[var(--uml-ink)]">{draft.galleryUrl}</span>
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--uml-line)] pt-4">
        <button
          type="button"
          data-bot="guest-reply-copy"
          disabled={issues.length > 0 || body.trim().length === 0}
          onClick={() => copyText(body, 'reply')}
          className="uml-gold-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs uppercase tracking-[0.12em] disabled:opacity-40"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {copied === 'reply' ? 'Copied' : 'Copy reply'}
        </button>
        <button
          type="button"
          data-bot="guest-reply-copy-gallery"
          onClick={() => copyText(draft.galleryUrl, 'gallery')}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--uml-line)] px-4 py-2 text-xs uppercase tracking-[0.12em] text-[var(--uml-ink)]"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {copied === 'gallery' ? 'Copied' : 'Copy gallery link'}
        </button>
        <p className="text-[11px] text-[var(--uml-muted)]" aria-live="polite">
          {copied === 'reply' ? 'Reply copied.' : copied === 'gallery' ? 'Gallery link copied.' : 'Copy does not send the note.'}
        </p>
      </div>
    </section>
  );
}
