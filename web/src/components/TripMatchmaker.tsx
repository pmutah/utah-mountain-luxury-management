import { useState, type FormEvent } from 'react';

type Match = { answer?: string; houses?: { name: string; href: string; line: string }[]; person?: boolean; error?: string };

/** Nora, on the public pages. She answers from the guide and the calendar, and hands the rest to a person. */
export function TripMatchmaker() {
  const [question, setQuestion] = useState('');
  const [match, setMatch] = useState<Match | null>(null);
  const [busy, setBusy] = useState(false);

  async function ask(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const response = await fetch('/api/public/match', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question }),
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as Match | null;
    setMatch(body ?? { error: 'Nora could not be reached. A person can take this.' });
    setBusy(false);
  }

  return (
    <section className="px-5 pb-16 sm:px-10" data-bot="trip-match">
      <h2 className="font-display text-3xl">Ask Nora</h2>
      <p className="mt-2 max-w-xl text-sm text-[var(--uml-muted)]">
        Tell her how many people, and whether you want the river, a hot tub, the pool, or skiing. She does not invent a price.
      </p>
      <form onSubmit={ask} className="mt-4 flex flex-wrap gap-3">
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="30 of us, hot tub, first week of March"
          className="min-w-[16rem] flex-1 rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2"
          data-bot="trip-match-question"
        />
        <button type="submit" className="uml-gold-btn rounded-full px-5 py-2 text-xs uppercase tracking-[0.16em]" disabled={busy}>
          Match a house
        </button>
      </form>
      {match && (
        <div className="mt-4 text-sm" data-bot="trip-match-answer">
          <p>{match.error || match.answer}</p>
          <ul className="mt-2 space-y-1">
            {(match.houses ?? []).map((house) => (
              <li key={house.href}>
                <a href={house.href} className="underline">{house.name}</a> — {house.line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
