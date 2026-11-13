import { useState, type FormEvent } from 'react';
import { experienceMenu } from '../lib/elite-experiences';
import type { HouseId } from '../lib/market/types';

/** Add-ons. A priced row uses the published price. An unpriced row is only a request. */
export function ExperienceMenu({ house }: { house: HouseId }) {
  const items = experienceMenu(house);
  const [email, setEmail] = useState('');
  const [line, setLine] = useState('');

  async function ask(item: string, event: FormEvent) {
    event.preventDefault();
    const response = await fetch('/api/public/experiences', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ house, item, email }),
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as { line?: string; error?: string } | null;
    setLine(body?.line ?? body?.error ?? 'That request was not saved.');
  }

  if (items.length === 0) return null;
  return (
    <section className="mt-6" data-bot="experience-menu">
      <h2 className="font-display text-3xl">Ask for something extra</h2>
      <ul className="mt-3 space-y-3">
        {items.map((item) => (
          <li key={item.id} className="uml-panel rounded-2xl p-4" data-priced={item.priced ? 'yes' : 'no'}>
            <p className="font-semibold">{item.name}{item.price !== null ? ` · $${item.price}` : ''}</p>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">{item.detail}</p>
            <form className="mt-2 flex flex-wrap gap-2" onSubmit={(event) => ask(item.id, event)}>
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" className="rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm" />
              <button type="submit" className="rounded-full border border-[var(--uml-line)] px-3 py-2 text-xs uppercase tracking-[0.14em]">Ask</button>
            </form>
          </li>
        ))}
      </ul>
      {line ? <p className="mt-3 text-sm" data-bot="experience-line">{line}</p> : null}
    </section>
  );
}
