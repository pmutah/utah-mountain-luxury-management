import { useState, type FormEvent } from 'react';
import type { HouseId } from '../lib/market/types';

/** A review stays off the house until a host approves it. */
export function ReviewForm({ house }: { house?: HouseId }) {
  const [who, setWho] = useState('');
  const [stayMonth, setStayMonth] = useState('');
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<HouseId | ''>(house ?? '');
  const [line, setLine] = useState('');

  async function send(event: FormEvent) {
    event.preventDefault();
    const response = await fetch('/api/public/reviews', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ house: chosen, who, stayMonth, text }),
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as { line?: string; error?: string } | null;
    setLine(body?.line ?? body?.error ?? 'The review was not saved.');
  }

  return (
    <main className="min-h-screen bg-[var(--uml-bg)] px-5 py-12 text-[var(--uml-ink)]" data-bot="review-form">
      <p className="uml-kicker">Utah Mountain Luxury</p>
      <h1 className="mt-2 font-display text-5xl">Leave a review</h1>
      <p className="mt-3 max-w-xl text-sm text-[var(--uml-muted)]">A host reads it before it appears on the house. Leave out codes and links.</p>
      <form onSubmit={send} className="mt-6 max-w-xl space-y-3">
        <select value={chosen} onChange={(event) => setChosen(event.target.value as HouseId)} className="w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" data-bot="review-house">
          <option value="">House</option>
          <option value="river">The River House</option>
          <option value="ranch">The Ranch House</option>
          <option value="lindon">The Lindon House</option>
        </select>
        <input value={who} onChange={(event) => setWho(event.target.value)} placeholder="First name and last initial" className="w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
        <input value={stayMonth} onChange={(event) => setStayMonth(event.target.value)} placeholder="Stay month, 2026-08" className="w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
        <textarea value={text} onChange={(event) => setText(event.target.value)} rows={5} className="w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
        <button type="submit" className="uml-gold-btn rounded-full px-5 py-3 text-xs uppercase tracking-[0.16em]">Send the review</button>
      </form>
      {line ? <p className="mt-4 text-sm" data-bot="review-line">{line}</p> : null}
    </main>
  );
}
