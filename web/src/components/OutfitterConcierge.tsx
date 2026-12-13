import { useEffect, useMemo, useState } from 'react';
import { houseStay } from '../lib/house-stay';
import type { HouseId } from '../lib/market/types';
import {
  GROCERY_GROUP_LABEL,
  OUTFITTER_CATEGORY_LABEL,
  OUTFITTER_HONESTY,
  OUTFITTER_MAX_NIGHTS,
  OUTFITTER_TABS,
  amountText,
  filterExperiences,
  formatOutfitterBrief,
  groceryList,
  houseLabel,
  outfitterConciergeEvent,
  outfitterNoraPrompt,
  type GroceryLine,
  type OutfitterExperience,
  type OutfitterTab,
} from '../lib/outfitter-concierge';

export function OutfitterConcierge({
  house,
  guests = 8,
  nights = 3,
}: {
  house: HouseId;
  guests?: number;
  nights?: number;
}) {
  const stay = houseStay(house);
  const label = houseLabel(house);
  const [tab, setTab] = useState<OutfitterTab>('all');
  const [rawGuests, setRawGuests] = useState(guests);
  const [rawNights, setRawNights] = useState(nights);
  const [selected, setSelected] = useState<string[]>([]);
  const [omitted, setOmitted] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setRawGuests(guests);
  }, [guests]);

  useEffect(() => {
    setRawNights(nights);
  }, [nights]);

  const plan = useMemo(() => groceryList(house, rawGuests, rawNights), [house, rawGuests, rawNights]);

  useEffect(() => {
    setOmitted([]);
  }, [house, plan.guests, plan.nights]);

  const visible = useMemo(
    () => filterExperiences(house, tab === 'all' || tab === 'grocery' ? 'all' : tab),
    [house, tab],
  );

  const keptGroceryIds = plan.lines.filter((line) => !omitted.includes(line.id)).map((line) => line.id);
  const groceryIds = keptGroceryIds.length === plan.lines.length ? undefined : keptGroceryIds;
  const brief = useMemo(
    () => formatOutfitterBrief(label, selected, plan.guests, plan.nights, { groceryIds }),
    [label, selected, plan.guests, plan.nights, groceryIds],
  );

  function toggleExperience(id: string) {
    setStatus(null);
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function toggleGrocery(id: string) {
    setStatus(null);
    setOmitted((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function copyWishlist() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(brief);
      setStatus('Copied. Paste it into your reserve note or a group text.');
    } catch {
      setStatus('Copy did not run. Select the wish list in the preview and copy it from there.');
    }
  }

  function askNora() {
    const prompt = outfitterNoraPrompt(label, selected, plan.guests, plan.nights, { groceryIds });
    window.dispatchEvent(outfitterConciergeEvent(prompt));
    setStatus('Nora has the wish list. Add your dates in the concierge when you are ready.');
  }

  const shortlist =
    selected.length === 0
      ? 'No experiences on the shortlist yet.'
      : selected.length === 1
        ? '1 experience on the shortlist.'
        : `${selected.length} experiences on the shortlist.`;

  return (
    <section
      id="outfitter-concierge"
      data-bot="outfitter-concierge"
      data-house={house}
      data-guests={plan.guests}
      data-nights={plan.nights}
      className="uml-panel rounded-[28px] p-5 sm:p-7"
      aria-labelledby="outfitter-concierge-title"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">Wish list</p>
      <h2 id="outfitter-concierge-title" className="mt-2 text-2xl text-[var(--uml-ink)]">
        Private chef, groceries, and canyon days
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="outfitter-honesty">
        {OUTFITTER_HONESTY}
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]">
        {label} sleeps {stay.sleeps}. Arrive {stay.checkIn}. Depart {stay.checkOut}.
      </p>

      <div className="mt-5 flex flex-wrap gap-3" data-bot="outfitter-party">
        <PartyStepper
          label="Guests"
          value={plan.guests}
          min={1}
          max={stay.sleeps}
          decBot="outfitter-guests-dec"
          incBot="outfitter-guests-inc"
          valueBot="outfitter-guests"
          onDec={() => setRawGuests(plan.guests - 1)}
          onInc={() => setRawGuests(plan.guests + 1)}
        />
        <PartyStepper
          label="Nights"
          value={plan.nights}
          min={1}
          max={OUTFITTER_MAX_NIGHTS}
          decBot="outfitter-nights-dec"
          incBot="outfitter-nights-inc"
          valueBot="outfitter-nights"
          onDec={() => setRawNights(plan.nights - 1)}
          onInc={() => setRawNights(plan.nights + 1)}
        />
      </div>
      {plan.clampNote ? <p className="mt-3 text-sm text-[var(--uml-muted)]">{plan.clampNote}</p> : null}

      <div className="mt-5 flex gap-2 overflow-x-auto" role="tablist" aria-label="Outfitter categories">
        {OUTFITTER_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-bot="outfitter-tab"
              data-tab={item.id}
              className={`min-h-[44px] shrink-0 rounded-full px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] ${
                active ? 'bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'text-[var(--uml-muted)]'
              }`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'grocery' ? (
        <GroceryBuilder planLines={plan.lines} intro={plan.intro} fireNote={plan.fireNote} omitted={omitted} onToggle={toggleGrocery} />
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {visible.map((item) => (
            <ExperienceCard key={item.id} item={item} on={selected.includes(item.id)} onToggle={toggleExperience} />
          ))}
        </div>
      )}

      <p className="mt-4 text-sm text-[var(--uml-ink)]" data-bot="outfitter-shortlist-count">
        {shortlist}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="outfitter-copy"
          className="min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-sm font-medium text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]"
          onClick={() => void copyWishlist()}
        >
          Copy Concierge Wishlist
        </button>
        <button
          type="button"
          data-bot="outfitter-ask-nora"
          className="min-h-[44px] rounded-full border border-[var(--uml-line)] px-4 text-sm text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]"
          onClick={askNora}
        >
          Ask Nora About These
        </button>
        <button
          type="button"
          data-bot="outfitter-clear"
          className="min-h-[44px] rounded-full px-4 text-sm text-[var(--uml-muted)]"
          onClick={() => {
            setSelected([]);
            setOmitted([]);
            setStatus(null);
          }}
        >
          Clear shortlist
        </button>
      </div>
      {status ? (
        <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="outfitter-copy-status" aria-live="polite">
          {status}
        </p>
      ) : null}

      <h3 className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Note to paste</h3>
      <pre
        data-bot="outfitter-brief"
        className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 font-sans text-sm leading-relaxed text-[var(--uml-ink)]"
      >
        {brief}
      </pre>
    </section>
  );
}

function PartyStepper({
  label,
  value,
  min,
  max,
  decBot,
  incBot,
  valueBot,
  onDec,
  onInc,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  decBot: string;
  incBot: string;
  valueBot: string;
  onDec: () => void;
  onInc: () => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-2 py-1">
      <span className="pl-2 text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">{label}</span>
      <button
        type="button"
        aria-label={`Fewer ${label.toLowerCase()}`}
        data-bot={decBot}
        className="min-h-[44px] min-w-[44px] rounded-full text-lg text-[var(--uml-ink)] disabled:opacity-40"
        onClick={onDec}
        disabled={value <= min}
      >
        −
      </button>
      <span className="min-w-8 text-center text-sm text-[var(--uml-ink)]" data-bot={valueBot}>
        {value}
      </span>
      <button
        type="button"
        aria-label={`More ${label.toLowerCase()}`}
        data-bot={incBot}
        className="min-h-[44px] min-w-[44px] rounded-full text-lg text-[var(--uml-ink)] disabled:opacity-40"
        onClick={onInc}
        disabled={value >= max}
      >
        +
      </button>
    </div>
  );
}

function ExperienceCard({
  item,
  on,
  onToggle,
}: {
  item: OutfitterExperience;
  on: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      data-bot="outfitter-card"
      data-experience={item.id}
      data-selected={on ? 'yes' : 'no'}
      onClick={() => onToggle(item.id)}
      className={`rounded-2xl border p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] ${
        on ? 'border-[var(--uml-gold)] bg-[var(--uml-bg-glow)]' : 'border-[var(--uml-line)] bg-[var(--uml-surface-2)]'
      }`}
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
        {OUTFITTER_CATEGORY_LABEL[item.category]}
      </span>
      <span className="mt-1 block text-lg text-[var(--uml-ink)]">{item.title}</span>
      <span className="mt-1 block text-sm text-[var(--uml-muted)]">{item.area}</span>
      <span className="mt-2 block text-sm leading-relaxed text-[var(--uml-ink)]">{item.summary}</span>
      <span className="mt-2 block text-sm leading-relaxed text-[var(--uml-muted)]">{item.coordination}</span>
      <span className="mt-3 block text-sm font-medium text-[var(--uml-gold)]">{on ? 'On the shortlist' : 'Add to shortlist'}</span>
    </button>
  );
}

function GroceryBuilder({
  planLines,
  intro,
  fireNote,
  omitted,
  onToggle,
}: {
  planLines: readonly GroceryLine[];
  intro: string;
  fireNote: string;
  omitted: readonly string[];
  onToggle: (id: string) => void;
}) {
  let group = '';
  return (
    <div className="mt-4" data-bot="outfitter-grocery">
      <p className="text-sm leading-relaxed text-[var(--uml-muted)]">{intro}</p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{fireNote}</p>
      <ul className="mt-4 grid gap-2">
        {planLines.map((line) => {
          const showGroup = line.group !== group;
          group = line.group;
          const kept = !omitted.includes(line.id);
          return (
            <li key={line.id}>
              {showGroup ? (
                <h3 className="mb-2 mt-3 text-sm font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]" data-bot="outfitter-grocery-group">
                  {GROCERY_GROUP_LABEL[line.group]}
                </h3>
              ) : null}
              <label className="flex min-h-[44px] items-start gap-3 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-3" data-bot="outfitter-grocery-line" data-grocery={line.id}>
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={kept}
                  onChange={() => onToggle(line.id)}
                />
                <span>
                  <span className="block text-sm font-medium text-[var(--uml-ink)]">{line.label}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-[var(--uml-muted)]">
                    {amountText(line)}. {line.detail}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
