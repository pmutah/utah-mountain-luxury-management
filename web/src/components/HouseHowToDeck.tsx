import * as React from 'react';
import { Copy, Search } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  HOW_TO_CATEGORY_LABEL,
  filterHowToCards,
  formatNoraHelpNote,
  howToCards,
  howToCategories,
  howToPlaceName,
  resolveHowToWing,
  type HowToCategory,
  type HowToWing,
} from '../lib/house-howto';

const INK = '#1c2b27';
const GOLD = '#8c6b2f';
const SNOW = '#fffdf8';
const PINE = '#f6f3ec';
const GLACIER = '#2e7a76';
const LINE = 'rgba(140, 107, 47, 0.35)';

function chipStyle(on: boolean): { background: string; color: string; borderColor: string } {
  if (on) return { background: GOLD, color: SNOW, borderColor: GOLD };
  return { background: 'transparent', color: INK, borderColor: 'rgba(28, 43, 39, 0.16)' };
}

export function HouseHowToDeck({
  house,
  wing,
}: {
  house: HouseId;
  wing?: HowToWing;
}) {
  const resolvedWing = resolveHowToWing(house, wing);
  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState<HowToCategory | 'all'>('all');
  const [note, setNote] = React.useState('');
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const cards = React.useMemo(() => howToCards(house, resolvedWing), [house, resolvedWing]);
  const categories = React.useMemo(() => howToCategories(cards), [cards]);
  const active = category === 'all' || categories.includes(category) ? category : 'all';
  const visible = React.useMemo(() => filterHowToCards(cards, query, active), [cards, query, active]);
  const place = howToPlaceName(house, resolvedWing);

  async function copyNote(cardId: string) {
    const ref = resolvedWing ? `${resolvedWing}:${cardId}` : cardId;
    const text = formatNoraHelpNote(house, ref, note);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(cardId);
      window.setTimeout(() => {
        setCopiedId((current) => (current === cardId ? null : current));
      }, 2000);
    } catch {
      setCopiedId(null);
    }
  }

  return (
    <section
      className="w-full rounded-3xl p-4 sm:p-6"
      data-bot="house-howto-deck"
      data-house={house}
      data-wing={resolvedWing ?? 'house'}
      data-count={visible.length}
      aria-label={`How-to deck for ${place}`}
      style={{
        background: `linear-gradient(165deg, ${SNOW} 0%, ${PINE} 48%, #e7efe9 100%)`,
        color: INK,
        border: `1px solid ${LINE}`,
        boxShadow: '0 18px 40px rgba(28, 43, 39, 0.12)',
      }}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: GLACIER }}>
        Alpine pine · Fresh snow
      </p>
      <h2 className="font-display mt-1 text-3xl leading-tight">{place}</h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed" style={{ color: '#3e524c' }}>
        Quick starts for the amenities this house publishes. Search, open the steps, and copy a Nora help note if
        something will not run.
      </p>

      <label className="mt-4 block text-sm font-semibold" htmlFor="house-howto-search">
        Search this house
        <span className="relative mt-2 block">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: GOLD }}
            aria-hidden="true"
          />
          <input
            id="house-howto-search"
            className="w-full rounded-2xl border py-3 pl-10 pr-4 text-base"
            style={{ background: SNOW, color: INK, borderColor: LINE }}
            data-bot="house-howto-search"
            value={query}
            placeholder="Try a room, a soak, or a shutoff"
            autoComplete="off"
            enterKeyHint="search"
            onChange={(event) => setQuery(event.target.value)}
          />
        </span>
      </label>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="How-to categories">
        <button
          type="button"
          className="min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm"
          style={chipStyle(active === 'all')}
          aria-pressed={active === 'all'}
          data-bot="house-howto-category-all"
          onClick={() => setCategory('all')}
        >
          All
        </button>
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className="min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm"
            style={chipStyle(active === item)}
            aria-pressed={active === item}
            data-bot={`house-howto-category-${item}`}
            onClick={() => setCategory(item)}
          >
            {HOW_TO_CATEGORY_LABEL[item]}
          </button>
        ))}
      </div>

      <label className="mt-4 block text-sm font-semibold" htmlFor="house-howto-note">
        Snag for Nora
        <textarea
          id="house-howto-note"
          className="mt-2 w-full rounded-2xl border px-4 py-3 text-base"
          style={{ background: SNOW, color: INK, borderColor: LINE }}
          data-bot="house-howto-note"
          rows={2}
          maxLength={400}
          value={note}
          placeholder="What happened? One line is enough."
          onChange={(event) => {
            setNote(event.target.value);
            setCopiedId(null);
          }}
        />
      </label>

      {visible.length === 0 ? (
        <p className="mt-4 text-sm leading-relaxed" data-bot="house-howto-empty" style={{ color: '#3e524c' }}>
          Nothing in this house matches that search.
        </p>
      ) : (
        <ul className="mt-4 grid gap-3" data-bot="house-howto-list">
          {visible.map((card) => (
            <li
              key={card.id}
              className="rounded-2xl border p-4"
              data-bot={`house-howto-card-${card.id}`}
              data-category={card.category}
              data-grounds={card.grounds}
              style={{ background: 'rgba(255, 253, 248, 0.94)', borderColor: LINE }}
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
                {HOW_TO_CATEGORY_LABEL[card.category]}
              </p>
              <h3 className="font-display mt-1 text-2xl leading-tight">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed">{card.summary}</p>
              {card.scopeNote ? (
                <p className="mt-2 text-sm leading-relaxed" style={{ color: '#3e524c' }} data-bot={`house-howto-scope-${card.id}`}>
                  {card.scopeNote}
                </p>
              ) : null}
              <details className="mt-3" data-bot={`house-howto-steps-${card.id}`}>
                <summary className="cursor-pointer text-sm font-semibold" style={{ color: GLACIER }}>
                  Step by step
                </summary>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
                  {card.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: '#3e524c' }}>
                  {card.etiquette}
                </p>
              </details>
              <button
                type="button"
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold sm:w-auto"
                style={{ background: GOLD, color: SNOW }}
                data-bot={`house-howto-copy-${card.id}`}
                onClick={() => void copyNote(card.id)}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copiedId === card.id ? 'Copied' : 'Copy Nora Help Note'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
