import * as React from 'react';
import { Bookmark, Copy, MapPin, Printer } from 'lucide-react';
import {
  MAKER_AUDIENCE_FILTERS,
  MAKER_AUDIENCE_LABEL,
  MAKER_COPY_LABEL,
  MAKER_DEFAULT_GROUP,
  MAKER_EMPTY_LABEL,
  MAKER_GUIDE_EYEBROW,
  MAKER_GUIDE_LEDE,
  MAKER_GUIDE_TITLE,
  MAKER_HOUSE_LABEL,
  MAKER_KILN_NOTICE,
  MAKER_KILN_TITLE,
  MAKER_MAP_LABEL,
  MAKER_MEDIUM_FILTERS,
  MAKER_MEDIUM_LABEL,
  MAKER_NOTE_LABEL,
  MAKER_NOTE_LIMIT,
  MAKER_NOTE_PLACEHOLDER,
  MAKER_PRINT_LABEL,
  MAKER_RESET_LABEL,
  MAKER_SAFETY_NOTICE,
  MAKER_SAFETY_TITLE,
  MAKER_SHEET_LABEL,
  MAKER_WINDOW_LABEL,
  MAKER_WINDOW_NOTE,
  MAKER_WINDOWS,
  MAKER_ZONE_FILTERS,
  MAKER_ZONE_LABEL,
  clampMakerGroup,
  createMakerDraft,
  formatMakerDaySheet,
  isMakerHouse,
  loadMakerDraft,
  makerGroupNote,
  makerHouseIntro,
  makerSleeps,
  makerSleepsLine,
  makerStaging,
  makerStayLine,
  makerStudiosFor,
  resetMakerDraft,
  saveMakerDraft,
  studioWindowNote,
  toggleMakerStudio,
  type MakerDraft,
  type MakerStorage,
  type MakerStudiosHouseScope,
} from '../lib/utah-maker-studios';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const GUIDE_CSS = `
[data-bot="utah-maker-studios-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--uml-glacier) 18%, transparent), transparent 42%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 12%, transparent), transparent 280px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="utah-maker-studios-guide"] .utah-maker-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="utah-maker-studios-guide"] button:focus-visible,
[data-bot="utah-maker-studios-guide"] a:focus-visible,
[data-bot="utah-maker-studios-guide"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="utah-maker-studios-guide"] button,
  [data-bot="utah-maker-studios-guide"] a {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="utah-maker-studios-guide"] *,
  [data-bot="utah-maker-studios-guide"] *::before,
  [data-bot="utah-maker-studios-guide"] *::after {
    animation: none !important;
    transition: none !important;
  }
}
@media print {
  [data-bot="utah-maker-studios-guide"] {
    box-shadow: none;
    background: white;
  }
  [data-bot="utah-maker-studios-guide"] [data-print="hide"] {
    display: none !important;
  }
}
`;

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)] disabled:cursor-not-allowed disabled:opacity-40';

export type UtahMakerStudiosGuideProps = {
  house?: MakerStudiosHouseScope;
  month?: number;
};

function groupLabel(group: number): string {
  return group === 1 ? '1 guest' : `${group} guests`;
}

function safeStorage(): MakerStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Hands-on studio planner for Provo Canyon, Utah Valley, Heber, and Park City.
 * The house prop picks River, Ranch, Lindon, or River + Ranch together.
 */
export function UtahMakerStudiosGuide({ house = 'together', month }: UtahMakerStudiosGuideProps) {
  const scope: MakerStudiosHouseScope = isMakerHouse(house) ? house : 'together';
  const [draft, setDraft] = React.useState<MakerDraft>(() =>
    createMakerDraft({ house: scope, month, group: MAKER_DEFAULT_GROUP }),
  );
  const [ready, setReady] = React.useState<MakerStudiosHouseScope | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setDraft(loadMakerDraft(safeStorage(), scope, month));
    setReady(scope);
    setNotice('');
  }, [scope, month]);

  React.useEffect(() => {
    if (ready !== scope || draft.house !== scope) return;
    saveMakerDraft(safeStorage(), draft);
  }, [ready, draft, scope]);

  const active = draft.house === scope ? draft : createMakerDraft({ house: scope, month, group: MAKER_DEFAULT_GROUP });
  const maxGroup = makerSleeps(scope);
  const group = clampMakerGroup(scope, active.group);
  const studios = makerStudiosFor(active.medium, active.audience, active.zone);
  const staging = makerStaging(scope);
  const sheet = formatMakerDaySheet(active);

  function update(next: Partial<MakerDraft>) {
    setDraft(createMakerDraft({ ...active, ...next, house: scope }));
    setNotice('');
  }

  async function copySheet() {
    const text = formatMakerDaySheet(active);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Copied the creative day sheet.');
    } catch {
      const node = sheetRef.current;
      if (!node) {
        setNotice('Copy did not run. Select the creative day sheet below.');
        return;
      }
      node.focus();
      node.select();
      setNotice('Copy did not run. The creative day sheet is selected so you can copy it.');
    }
  }

  function printSheet() {
    if (typeof window === 'undefined' || typeof window.print !== 'function') {
      setNotice('Print did not run. The creative day sheet is on this page.');
      return;
    }
    window.print();
  }

  function resetSheet() {
    setDraft(resetMakerDraft(safeStorage(), scope, month));
    setNotice('Creative day sheet reset for this house.');
  }

  return (
    <section
      id="utah-maker-studios-guide"
      data-bot="utah-maker-studios-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={scope}
      data-window={active.window}
      data-medium={active.medium}
      data-audience={active.audience}
      data-zone={active.zone}
      data-group={group}
      data-sleeps={maxGroup}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
      aria-labelledby="utah-maker-studios-title"
    >
      <style>{GUIDE_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">{MAKER_GUIDE_EYEBROW}</p>
        <h2 id="utah-maker-studios-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          {MAKER_GUIDE_TITLE}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">{MAKER_GUIDE_LEDE}</p>
        <p
          className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
          data-bot="utah-maker-studios-house"
        >
          {MAKER_HOUSE_LABEL[scope]}
        </p>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-maker-studios-intro">
          {makerHouseIntro(scope)}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-maker-studios-sleeps">
          {makerSleepsLine(scope)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-maker-studios-stay">
          {makerStayLine(scope)}
        </p>
        <div className="utah-maker-well mt-5 rounded-[24px] border-l-4 border-[var(--uml-gold)] px-4 py-4" data-bot="utah-maker-studios-kiln">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">{MAKER_KILN_TITLE}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{MAKER_KILN_NOTICE}</p>
        </div>
        <div className="utah-maker-well mt-3 rounded-[24px] border-l-4 border-[var(--uml-gold)] px-4 py-4" data-bot="utah-maker-studios-safety">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">{MAKER_SAFETY_TITLE}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{MAKER_SAFETY_NOTICE}</p>
        </div>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Seasonal window">
          {MAKER_WINDOWS.map((id) => (
            <button
              key={id}
              type="button"
              className={active.window === id ? chipOn : chipIdle}
              data-bot="utah-maker-studios-window"
              data-window={id}
              aria-pressed={active.window === id}
              onClick={() => update({ window: id })}
            >
              {MAKER_WINDOW_LABEL[id]}
            </button>
          ))}
        </div>
        <p
          className="utah-maker-well rounded-[24px] px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]"
          data-bot="utah-maker-studios-window-note"
          data-window={active.window}
        >
          {MAKER_WINDOW_NOTE[active.window]}
        </p>

        <FilterRow
          label="Medium"
          bot="utah-maker-studios-medium"
          attr="data-medium"
          options={MAKER_MEDIUM_FILTERS}
          labels={MAKER_MEDIUM_LABEL}
          selected={active.medium}
          onSelect={(medium) => update({ medium })}
        />
        <FilterRow
          label="Who it is for"
          bot="utah-maker-studios-audience"
          attr="data-audience"
          options={MAKER_AUDIENCE_FILTERS}
          labels={MAKER_AUDIENCE_LABEL}
          selected={active.audience}
          onSelect={(audience) => update({ audience })}
        />
        <FilterRow
          label="Travel zone"
          bot="utah-maker-studios-zone"
          attr="data-zone"
          options={MAKER_ZONE_FILTERS}
          labels={MAKER_ZONE_LABEL}
          selected={active.zone}
          onSelect={(zone) => update({ zone })}
        />

        <div className="utah-maker-well rounded-[24px] px-4 py-4" data-bot="utah-maker-studios-group">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">Studio group</p>
          <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Studio group size">
            <button
              type="button"
              className={chipIdle}
              data-bot="utah-maker-studios-group-fewer"
              onClick={() => update({ group: group - 1 })}
              disabled={group <= 1}
            >
              Fewer
            </button>
            <p className="min-w-24 text-center text-sm font-semibold text-[var(--uml-ink)]" data-bot="utah-maker-studios-group-count">
              {groupLabel(group)}
            </p>
            <button
              type="button"
              className={chipIdle}
              data-bot="utah-maker-studios-group-more"
              onClick={() => update({ group: group + 1 })}
              disabled={group >= maxGroup}
            >
              More
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-maker-studios-group-note">
            {makerGroupNote(group)}
          </p>
        </div>

        <p className="text-sm text-[var(--uml-muted)]" data-bot="utah-maker-studios-saved">
          {active.studioIds.length} saved for {MAKER_HOUSE_LABEL[scope]}.
        </p>

        {studios.length === 0 ? (
          <p className="utah-maker-well rounded-[24px] px-4 py-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-maker-studios-empty">
            {MAKER_EMPTY_LABEL}
          </p>
        ) : (
          <ul className="space-y-4">
            {studios.map((item) => {
              const saved = active.studioIds.includes(item.id);
              return (
                <li
                  key={item.id}
                  className="utah-maker-well rounded-[24px] px-4 py-4 sm:px-5"
                  data-bot="utah-maker-studios-card"
                  data-studio={item.id}
                  data-zone={item.zone}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                    {MAKER_ZONE_LABEL[item.zone]}
                  </p>
                  <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{item.name}</h3>
                  <p className="mt-1 text-sm text-[var(--uml-muted)]">{item.area}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{item.detail}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
                    {item.media.map((medium) => MAKER_MEDIUM_LABEL[medium]).join(', ')}
                    {' · '}
                    {item.audiences.map((audience) => MAKER_AUDIENCE_LABEL[audience]).join(', ')}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-maker-studios-window-fit">
                    {studioWindowNote(item, active.window)}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="utah-maker-studios-corridor">
                    {item.corridors[scope]}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot="utah-maker-studios-map"
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--uml-ink)] underline decoration-[var(--uml-gold)] underline-offset-4"
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      {MAKER_MAP_LABEL}
                    </a>
                    <button
                      type="button"
                      className={saved ? chipOn : chipIdle}
                      data-bot="utah-maker-studios-save"
                      data-studio={item.id}
                      data-saved={saved ? 'yes' : 'no'}
                      aria-pressed={saved}
                      aria-label={saved ? `Remove ${item.name} from the creative day sheet` : `Save ${item.name} to the creative day sheet`}
                      onClick={() => update({ studioIds: toggleMakerStudio(active.studioIds, item.id) })}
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

        <section className="utah-maker-well rounded-[24px] px-4 py-4 sm:px-5" data-bot="utah-maker-studios-staging">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Post-workshop return</p>
          <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{staging.title}</h3>
          {staging.lines.map((line) => (
            <p key={line} className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">
              {line}
            </p>
          ))}
        </section>

        <div className="utah-maker-well rounded-[24px] px-4 py-4 sm:px-5">
          <label htmlFor="utah-maker-studios-note" className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {MAKER_NOTE_LABEL}
          </label>
          <textarea
            id="utah-maker-studios-note"
            rows={4}
            maxLength={MAKER_NOTE_LIMIT}
            value={active.note}
            placeholder={MAKER_NOTE_PLACEHOLDER}
            data-bot="utah-maker-studios-note"
            autoComplete="off"
            onChange={(event) => update({ note: event.target.value })}
            onBlur={() => {
              if (active.note === active.note.trim()) return;
              update({ note: active.note.trim() });
            }}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
          <div className="mt-4 flex flex-wrap items-center gap-3" data-print="hide">
            <button type="button" className={chipOn} data-bot="utah-maker-studios-copy" onClick={() => void copySheet()}>
              <Copy className="mr-2 inline h-3.5 w-3.5" aria-hidden="true" />
              {MAKER_COPY_LABEL}
            </button>
            <button type="button" className={chipIdle} data-bot="utah-maker-studios-print" onClick={printSheet}>
              <Printer className="mr-2 inline h-3.5 w-3.5" aria-hidden="true" />
              {MAKER_PRINT_LABEL}
            </button>
            <button type="button" className={chipIdle} data-bot="utah-maker-studios-reset" onClick={resetSheet}>
              {MAKER_RESET_LABEL}
            </button>
          </div>
          {notice ? (
            <p className="mt-3 text-sm text-[var(--uml-gold)]" aria-live="polite" data-bot="utah-maker-studios-notice">
              {notice}
            </p>
          ) : null}
          <label htmlFor="utah-maker-studios-sheet" className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {MAKER_SHEET_LABEL}
          </label>
          <textarea
            id="utah-maker-studios-sheet"
            ref={sheetRef}
            readOnly
            spellCheck={false}
            rows={12}
            value={sheet}
            data-bot="utah-maker-studios-sheet"
            aria-label="Creative day sheet"
            onFocus={(focusEvent) => focusEvent.currentTarget.select()}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
        </div>
      </div>
    </section>
  );
}

export type { MakerStudiosHouseScope };

function FilterRow<T extends string>({
  label,
  bot,
  attr,
  options,
  labels,
  selected,
  onSelect,
}: {
  label: string;
  bot: string;
  attr: 'data-medium' | 'data-audience' | 'data-zone';
  options: readonly T[];
  labels: Record<T, string>;
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((id) => (
        <button
          key={id}
          type="button"
          className={selected === id ? chipOn : chipIdle}
          data-bot={bot}
          {...{ [attr]: id }}
          aria-pressed={selected === id}
          onClick={() => onSelect(id)}
        >
          {labels[id]}
        </button>
      ))}
    </div>
  );
}
