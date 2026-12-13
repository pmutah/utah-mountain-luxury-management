import * as React from 'react';
import { Bookmark, Copy, MapPin } from 'lucide-react';
import {
  DRINKS_AGE_LABEL,
  DRINKS_BAC_NOTICE,
  DRINKS_BAC_TITLE,
  DRINKS_CATEGORY_FILTERS,
  DRINKS_CATEGORY_LABEL,
  DRINKS_COPY_LABEL,
  DRINKS_DABS_NOTICE,
  DRINKS_DABS_TITLE,
  DRINKS_DEFAULT_GUESTS,
  DRINKS_GUIDE_EYEBROW,
  DRINKS_GUIDE_LEDE,
  DRINKS_GUIDE_TITLE,
  DRINKS_HOUSE_LABEL,
  DRINKS_MAP_LABEL,
  DRINKS_NOTE_LABEL,
  DRINKS_NOTE_LIMIT,
  DRINKS_NOTE_PLACEHOLDER,
  DRINKS_RESET_LABEL,
  DRINKS_SEASON_LABEL,
  DRINKS_SEASON_NOTE,
  DRINKS_SEASONS,
  DRINKS_SHEET_LABEL,
  DRINKS_STYLE_LABEL,
  DRINKS_STYLE_NOTE,
  DRINKS_STYLES,
  createDrinksDraft,
  drinksChecklistItems,
  drinksHosting,
  drinksSleeps,
  drinksSleepsLine,
  drinksSpotsFor,
  drinksStayRhythm,
  formatDrinksSheet,
  isDrinksHouse,
  loadDrinksDraft,
  resetDrinksDraft,
  saveDrinksDraft,
  toggleDrinksSpot,
  type DrinksCheckId,
  type DrinksDraft,
  type DrinksHouseScope,
  type DrinksStorage,
} from '../lib/utah-drinks-tasting';

export type { DrinksHouseScope };

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="utah-drinks-tasting-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--uml-glacier) 18%, transparent), transparent 42%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 12%, transparent), transparent 280px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="utah-drinks-tasting-guide"] .utah-drinks-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="utah-drinks-tasting-guide"] button:focus-visible,
[data-bot="utah-drinks-tasting-guide"] a:focus-visible,
[data-bot="utah-drinks-tasting-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-drinks-tasting-guide"] button,
  [data-bot="utah-drinks-tasting-guide"] a {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-drinks-tasting-guide"] *,
  [data-bot="utah-drinks-tasting-guide"] *::before,
  [data-bot="utah-drinks-tasting-guide"] *::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] disabled:cursor-not-allowed disabled:opacity-40';

export type UtahDrinksTastingGuideProps = { house?: DrinksHouseScope; month?: number };

function guestLabel(guests: number): string {
  return guests === 1 ? '1 guest' : `${guests} guests`;
}

function safeStorage(): DrinksStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Safety-first Utah craft sip planner for 21+ tastings and alcohol-free family evenings.
 * The house prop picks River, Ranch, Lindon, or River + Ranch together.
 */
export function UtahDrinksTastingGuide({ house = 'together', month }: UtahDrinksTastingGuideProps) {
  const scope: DrinksHouseScope = isDrinksHouse(house) ? house : 'together';
  const [draft, setDraft] = React.useState<DrinksDraft>(() =>
    createDrinksDraft({ house: scope, month, guests: DRINKS_DEFAULT_GUESTS }),
  );
  const [ready, setReady] = React.useState<DrinksHouseScope | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setDraft(loadDrinksDraft(safeStorage(), scope, month));
    setReady(scope);
    setNotice('');
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveDrinksDraft(safeStorage(), draft);
  }, [ready, draft, scope]);

  const active = draft.house === scope ? draft : createDrinksDraft({ house: scope, month, guests: DRINKS_DEFAULT_GUESTS });
  const spots = drinksSpotsFor(active.style, active.category);
  const hosting = drinksHosting(active.house);
  const checks = drinksChecklistItems(active.house);
  const sheet = formatDrinksSheet(active);
  const maxGuests = drinksSleeps(active.house);

  function update(next: Partial<DrinksDraft>) {
    setDraft(createDrinksDraft({ ...active, ...next, house: scope }));
    setNotice('');
  }

  function toggleCheck(id: DrinksCheckId) {
    update({ checks: { ...active.checks, [id]: !active.checks[id] } });
  }

  async function copySheet() {
    const text = formatDrinksSheet(active);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Copied the evening sips sheet.');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setNotice('Copy did not run. Select the evening sips sheet below.');
        return;
      }
      node.focus();
      node.select();
      setNotice('Copy did not run. The evening sips sheet is selected so you can copy it.');
    }
  }

  function resetSheet() {
    setDraft(resetDrinksDraft(safeStorage(), scope, month));
    setNotice('Evening sips sheet reset for this house.');
  }

  return (
    <section
      id="utah-drinks-tasting-guide"
      data-bot="utah-drinks-tasting-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={scope}
      data-season={active.season}
      data-style={active.style}
      data-category={active.category}
      data-guests={active.guests}
      data-sleeps={maxGuests}
      data-hot-tub={scope === 'lindon' ? 'no' : 'yes'}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
      aria-labelledby="utah-drinks-title"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">{DRINKS_GUIDE_EYEBROW}</p>
        <h2 id="utah-drinks-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          {DRINKS_GUIDE_TITLE}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">{DRINKS_GUIDE_LEDE}</p>
        <p
          className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
          data-bot="utah-drinks-house"
        >
          {DRINKS_HOUSE_LABEL[scope]}
        </p>
        <div
          className="utah-drinks-well mt-5 rounded-[24px] border-l-4 border-[var(--uml-gold)] px-4 py-4"
          data-bot="utah-drinks-bac"
          role="note"
        >
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">{DRINKS_BAC_TITLE}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{DRINKS_BAC_NOTICE}</p>
        </div>
        <div className="utah-drinks-well mt-3 rounded-[24px] border-l-4 border-[var(--uml-gold)] px-4 py-4" data-bot="utah-drinks-dabs" role="note">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">{DRINKS_DABS_TITLE}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{DRINKS_DABS_NOTICE}</p>
        </div>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Season">
          {DRINKS_SEASONS.map((id) => (
            <button
              key={id}
              type="button"
              className={active.season === id ? chipOn : chipIdle}
              data-bot="utah-drinks-season"
              data-season={id}
              aria-pressed={active.season === id}
              onClick={() => update({ season: id })}
            >
              {DRINKS_SEASON_LABEL[id]}
            </button>
          ))}
        </div>
        <p
          className="utah-drinks-well rounded-[24px] px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]"
          data-bot="utah-drinks-season-note"
          data-season={active.season}
        >
          {DRINKS_SEASON_NOTE[active.season]}
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Group style">
          {DRINKS_STYLES.map((id) => (
            <button
              key={id}
              type="button"
              className={active.style === id ? chipOn : chipIdle}
              data-bot="utah-drinks-style"
              data-style={id}
              aria-pressed={active.style === id}
              onClick={() => update({ style: id })}
            >
              {DRINKS_STYLE_LABEL[id]}
            </button>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-drinks-style-note">
          {DRINKS_STYLE_NOTE[active.style]}
        </p>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
          {DRINKS_CATEGORY_FILTERS.map((id) => (
            <button
              key={id}
              type="button"
              className={active.category === id ? chipOn : chipIdle}
              data-bot="utah-drinks-category"
              data-category={id}
              aria-pressed={active.category === id}
              onClick={() => update({ category: id })}
            >
              {DRINKS_CATEGORY_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="utah-drinks-well rounded-[24px] px-4 py-4" data-bot="utah-drinks-guests">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">Guests</p>
          <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="utah-drinks-sleeps">
            {drinksSleepsLine(scope)}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-drinks-stay">
            {drinksStayRhythm(scope)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Guest count">
            <button
              type="button"
              className={chipIdle}
              data-bot="utah-drinks-guests-fewer"
              onClick={() => update({ guests: active.guests - 1 })}
              disabled={active.guests <= 1}
            >
              Fewer
            </button>
            <p className="min-w-24 text-center text-sm font-semibold text-[var(--uml-ink)]" data-bot="utah-drinks-guest-count" aria-live="polite">
              {guestLabel(active.guests)}
            </p>
            <button
              type="button"
              className={chipIdle}
              data-bot="utah-drinks-guests-more"
              onClick={() => update({ guests: active.guests + 1 })}
              disabled={active.guests >= maxGuests}
            >
              More
            </button>
          </div>
        </div>

        <p className="text-sm text-[var(--uml-muted)]" data-bot="utah-drinks-saved">
          {active.spotIds.length} saved for {DRINKS_HOUSE_LABEL[scope]}.
        </p>

        {spots.length === 0 ? (
          <p className="utah-drinks-well rounded-[24px] px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-drinks-empty">
            Nothing in this filter is on the guide.
          </p>
        ) : (
          <ul className="space-y-4">
            {spots.map((item) => {
              const saved = active.spotIds.includes(item.id);
              return (
                <li
                  key={item.id}
                  className="utah-drinks-well rounded-[24px] px-4 py-4 sm:px-5"
                  data-bot="utah-drinks-card"
                  data-spot={item.id}
                  data-category={item.category}
                  data-age={item.ageAccess}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                    {DRINKS_CATEGORY_LABEL[item.category]}
                  </p>
                  <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{item.name}</h3>
                  <p className="mt-1 text-sm text-[var(--uml-muted)]">{item.area}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{DRINKS_AGE_LABEL[item.ageAccess]}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{item.detail}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-drinks-corridor">
                    {item.corridors[scope]}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot="utah-drinks-map"
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--uml-ink)] underline decoration-[var(--uml-gold)] underline-offset-4"
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      {DRINKS_MAP_LABEL}
                    </a>
                    <button
                      type="button"
                      className={saved ? chipOn : chipIdle}
                      data-bot="utah-drinks-save"
                      data-spot={item.id}
                      data-saved={saved ? 'yes' : 'no'}
                      aria-pressed={saved}
                      aria-label={saved ? `Remove ${item.name} from the evening sheet` : `Save ${item.name} to the evening sheet`}
                      onClick={() => update({ spotIds: toggleDrinksSpot(active.spotIds, item.id) })}
                    >
                      <Bookmark
                        className={saved ? 'mr-2 inline h-3.5 w-3.5 fill-[var(--uml-gold-ink)]' : 'mr-2 inline h-3.5 w-3.5'}
                        aria-hidden="true"
                      />
                      {saved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <section className="utah-drinks-well rounded-[24px] px-4 py-4 sm:px-5" data-bot="utah-drinks-hosting">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">House hosting</p>
          <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{hosting.title}</h3>
          {hosting.lines.map((line) => (
            <p key={line} className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">
              {line}
            </p>
          ))}
        </section>

        <section className="utah-drinks-well rounded-[24px] px-4 py-4 sm:px-5" data-bot="utah-drinks-checklist">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Hosting and safety checklist</h3>
          <div className="mt-3 flex flex-col gap-2">
            {checks.map((item) => {
              const on = active.checks[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  className={on ? chipOn : chipIdle}
                  data-bot="utah-drinks-check"
                  data-check={item.id}
                  data-checked={on ? 'yes' : 'no'}
                  aria-pressed={on}
                  onClick={() => toggleCheck(item.id)}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        <div className="utah-drinks-well rounded-[24px] px-4 py-4 sm:px-5">
          <label htmlFor="utah-drinks-note" className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {DRINKS_NOTE_LABEL}
          </label>
          <textarea
            id="utah-drinks-note"
            rows={4}
            maxLength={DRINKS_NOTE_LIMIT}
            value={active.note}
            placeholder={DRINKS_NOTE_PLACEHOLDER}
            data-bot="utah-drinks-note"
            autoComplete="off"
            onChange={(event) => update({ note: event.target.value })}
            onBlur={() => {
              if (active.note === active.note.trim()) return;
              update({ note: active.note.trim() });
            }}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={chipOn} data-bot="utah-drinks-copy" onClick={() => void copySheet()}>
              <Copy className="mr-2 inline h-3.5 w-3.5" aria-hidden="true" />
              {DRINKS_COPY_LABEL}
            </button>
            <button type="button" className={chipIdle} data-bot="utah-drinks-reset" onClick={resetSheet}>
              {DRINKS_RESET_LABEL}
            </button>
          </div>
          {notice ? (
            <p className="mt-3 text-sm text-[var(--uml-gold)]" aria-live="polite" data-bot="utah-drinks-notice">
              {notice}
            </p>
          ) : null}
          <label htmlFor="utah-drinks-sheet" className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {DRINKS_SHEET_LABEL}
          </label>
          <textarea
            id="utah-drinks-sheet"
            ref={sheetRef}
            readOnly
            spellCheck={false}
            rows={12}
            value={sheet}
            data-bot="utah-drinks-sheet"
            aria-label="Evening Sips and DABS Sheet"
            onFocus={(focusEvent) => focusEvent.currentTarget.select()}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
        </div>
      </div>
    </section>
  );
}
