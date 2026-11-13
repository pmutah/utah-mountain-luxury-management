import { useState, type FormEvent } from 'react';
import type { HouseId } from '../lib/market/types';

/** Save a quote or watch dates. The emails and the watches do not include a price. */
export function QuoteCapture({ house, checkIn, checkOut, guests }: { house: HouseId; checkIn: string; checkOut: string; guests: string }) {
  const [email, setEmail] = useState('');
  const [line, setLine] = useState('');

  async function send(kind: 'quote' | 'watch', event: FormEvent) {
    event.preventDefault();
    const path = kind === 'quote' ? '/api/public/quote-save' : '/api/public/date-watch';
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, house, checkIn, checkOut, guests }),
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as { line?: string; error?: string; mailed?: boolean; member?: string } | null;
    if (!response || !body) {
      setLine('That could not be saved. Nothing was sent.');
      return;
    }
    if (kind === 'quote') {
      setLine(body.error ?? `${body.mailed ? 'The link is in your email.' : 'Saved. The email did not go out.'} ${body.member ?? ''}`);
      return;
    }
    setLine(body.line ?? body.error ?? 'The watch was not saved.');
  }

  return (
    <form className="uml-panel mt-4 rounded-3xl p-5" data-bot="quote-capture" onSubmit={(event) => send('quote', event)}>
      <p className="uml-kicker">Keep these dates</p>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">Email yourself the page, or ask to be told if these dates can be quoted. Neither one holds the nights.</p>
      <input
        type="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="Email"
        className="mt-3 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2"
        data-bot="quote-capture-email"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className="uml-gold-btn rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]" data-bot="quote-email">
          Email my quote
        </button>
        <button type="button" className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-xs uppercase tracking-[0.14em]" data-bot="date-watch" onClick={(event) => send('watch', event)}>
          Tell me if these dates open
        </button>
      </div>
      {line ? <p className="mt-3 text-sm" data-bot="quote-capture-line">{line}</p> : null}
      <button
        type="button"
        className="mt-4 text-xs uppercase tracking-[0.14em] underline"
        data-bot="open-board"
        onClick={() => {
          fetch('/api/public/trip', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ house, checkIn, checkOut, guests }),
          })
            .then((response) => response.json())
            .then((body: { href?: string; error?: string }) => {
              if (body.href) window.location.assign(body.href);
              else setLine(body.error ?? 'The board was not opened.');
            })
            .catch(() => setLine('The board was not opened.'));
        }}
      >
        Plan this with your group
      </button>
    </form>
  );
}
