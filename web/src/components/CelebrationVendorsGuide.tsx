import * as React from 'react';
import { Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import { SUNDAY_HOURS_REMINDER } from '../lib/canyon-provisions';
import {
  VENDOR_COPY_LABEL,
  VENDOR_HOUSES,
  VENDOR_NORA_LINE,
  VENDOR_NOTE_LIMIT,
  VENDOR_OCCASION_LABEL,
  VENDOR_OCCASIONS,
  VENDOR_RESET_LABEL,
  VENDOR_SHEET_HEADING,
  VENDOR_SHEET_SHARE,
  VENDOR_STATUS_LABEL,
  VENDOR_STATUSES,
  VENDOR_SUNDAY_SHOPS,
  createVendorPlan,
  isVendorHouse,
  loadVendorPlan,
  resetVendorPlan,
  saveVendorPlan,
  setVendorNeeded,
  setVendorNote,
  setVendorOccasion,
  setVendorStatus,
  vendorDesk,
  vendorHouseLabel,
} from '../lib/celebration-vendors';
import type { VendorDesk, VendorHouse, VendorLine, VendorStatus } from '../lib/celebration-vendors';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const VENDOR_CSS = `
[data-bot="celebration-vendors-guide"] {
  color: var(--uml-ink);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 16%, transparent), transparent 180px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="celebration-vendors-guide"] .vendor-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="celebration-vendors-guide"] .vendor-staging {
  border-left: 3px solid var(--uml-gold);
}
[data-bot="celebration-vendors-guide"] :is(button, input, select, textarea, a):focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="celebration-vendors-guide"] button,
  [data-bot="celebration-vendors-guide"] input,
  [data-bot="celebration-vendors-guide"] select,
  [data-bot="celebration-vendors-guide"] a {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="celebration-vendors-guide"] *,
  [data-bot="celebration-vendors-guide"] *::before,
  [data-bot="celebration-vendors-guide"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

export type CelebrationVendorsGuideProps = {
  house?: HouseId | 'together';
};

function chipClass(on: boolean): string {
  if (on) {
    return `rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--uml-gold-ink)] ${FOCUS}`;
  }
  return `rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

const fieldClass = `mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`;

export function CelebrationVendorsGuide({ house }: CelebrationVendorsGuideProps) {
  const controlled = isVendorHouse(house);
  const [picked, setPicked] = React.useState<VendorHouse>(isVendorHouse(house) ? house : 'river');
  const active: VendorHouse = isVendorHouse(house) ? house : picked;
  const [plan, setPlan] = React.useState(() => createVendorPlan({ house: active }));
  const [readyHouse, setReadyHouse] = React.useState<VendorHouse | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setPlan(loadVendorPlan(window.localStorage, active));
    setReadyHouse(active);
  }, [active]);

  React.useEffect(() => {
    if (readyHouse !== active || plan.house !== active) return;
    saveVendorPlan(window.localStorage, plan);
  }, [active, plan, readyHouse]);

  const shown = plan.house === active ? plan : createVendorPlan({ house: active });
  const desk = vendorDesk(shown);

  function commit(next: ReturnType<typeof createVendorPlan>) {
    setPlan(next);
    setNotice('');
  }

  function chooseHouse(next: VendorHouse) {
    if (controlled) return;
    setPicked(next);
    setNotice('');
  }

  async function copySheet() {
    const node = sheetRef.current;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(desk.sheet);
      setNotice(`Copied. ${VENDOR_SHEET_SHARE}`);
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The coordination sheet is selected in the box.');
    }
  }

  function resetShortlist() {
    setPlan(resetVendorPlan(window.localStorage, active));
    setNotice('Shortlist reset.');
  }

  return (
    <section
      data-bot="celebration-vendors-guide"
      data-themes="alpine-pine fresh-snow"
      data-house={desk.plan.house}
      data-controlled={controlled ? 'yes' : 'no'}
      data-occasion={desk.plan.occasion}
      data-sleeps={desk.sleeps}
      className="rounded-[28px] p-5 text-[var(--uml-ink)] sm:p-7"
      aria-labelledby="celebration-vendors-title"
    >
      <style>{VENDOR_CSS}</style>
      <p className="uml-kicker">Utah celebration sourcing</p>
      <h2 id="celebration-vendors-title" className="mt-2 font-display text-4xl text-[var(--uml-ink)]">
        Cake, flowers, and the vendors for the stay
      </h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Source a cake, flowers, a caterer, a photographer, groceries, and decor for the stay. Every link is a map
        search so you can confirm live hours, reviews, and availability. Nothing here books a vendor.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="celebration-vendors-house">
        {desk.label}
      </p>
      <p className="uml-num mt-1 text-sm text-[var(--uml-gold)]" data-bot="celebration-vendors-sleeps">
        Sleeps {desk.sleeps}
      </p>
      <p className="mt-1 text-sm text-[var(--uml-ink)]" data-bot="celebration-vendors-quiet">
        Quiet hours {desk.clock}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="celebration-vendors-guard">
        {desk.guard}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="celebration-vendors-nora">
        {VENDOR_NORA_LINE}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="celebration-vendors-sunday-shops">
        {VENDOR_SUNDAY_SHOPS}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="celebration-vendors-sunday">
        {SUNDAY_HOURS_REMINDER}
      </p>
      <p
        className="vendor-staging mt-4 max-w-3xl rounded-r-2xl py-1 pl-4 text-sm leading-relaxed text-[var(--uml-ink)]"
        data-bot="celebration-vendors-staging"
      >
        {desk.staging}
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="celebration-vendors-kitchen">
        {desk.kitchen}
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="celebration-vendors-setting">
        {desk.setting}
      </p>

      {controlled ? null : (
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
          {VENDOR_HOUSES.map((id) => (
            <button
              key={id}
              type="button"
              data-bot={`celebration-vendors-house-${id}`}
              aria-pressed={active === id}
              onClick={() => chooseHouse(id)}
              className={chipClass(active === id)}
            >
              {vendorHouseLabel(id)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Occasion">
        {VENDOR_OCCASIONS.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`celebration-vendors-occasion-${id}`}
            aria-pressed={shown.occasion === id}
            onClick={() => commit(setVendorOccasion(shown, id))}
            className={chipClass(shown.occasion === id)}
          >
            {VENDOR_OCCASION_LABEL[id]}
          </button>
        ))}
      </div>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="celebration-vendors-occasion-detail">
        {desk.occasionDetail}
      </p>

      <div className="mt-6 grid gap-4">
        {desk.directory.map((entry) => {
          const line = shown.lines.find((row) => row.category === entry.category);
          if (!line) return null;
          return (
            <CategoryCard
              key={entry.category}
              entry={entry}
              line={line}
              onNeeded={(needed) => commit(setVendorNeeded(shown, entry.category, needed))}
              onStatus={(status) => commit(setVendorStatus(shown, entry.category, status))}
              onNote={(note) => commit(setVendorNote(shown, entry.category, note))}
            />
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="celebration-vendors-copy"
          onClick={() => void copySheet()}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] ${FOCUS}`}
        >
          <Copy className="h-4 w-4" aria-hidden />
          {VENDOR_COPY_LABEL}
        </button>
        <button
          type="button"
          data-bot="celebration-vendors-reset"
          onClick={resetShortlist}
          className={`inline-flex min-h-11 items-center rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
        >
          {VENDOR_RESET_LABEL}
        </button>
      </div>
      {notice ? (
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="celebration-vendors-copy-status" aria-live="polite">
          {notice}
        </p>
      ) : null}

      <h3 className="mt-6 font-display text-2xl text-[var(--uml-ink)]">{VENDOR_SHEET_HEADING}</h3>
      <textarea
        ref={sheetRef}
        readOnly
        value={desk.sheet}
        rows={16}
        aria-label={VENDOR_SHEET_HEADING}
        data-bot="celebration-vendors-sheet"
        className={`mt-3 max-h-96 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)] ${FOCUS}`}
      />
    </section>
  );
}

function CategoryCard({
  entry,
  line,
  onNeeded,
  onStatus,
  onNote,
}: {
  entry: VendorDesk['directory'][number];
  line: VendorLine;
  onNeeded: (needed: boolean) => void;
  onStatus: (status: VendorStatus) => void;
  onNote: (note: string) => void;
}) {
  return (
    <article
      className="vendor-well rounded-3xl p-4"
      data-bot={`celebration-vendors-category-${entry.category}`}
      data-needed={line.needed ? 'yes' : 'no'}
      data-status={line.status}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">{entry.label}</h3>
        <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--uml-ink)]" htmlFor={`celebration-vendors-needed-${entry.category}`}>
          <input
            id={`celebration-vendors-needed-${entry.category}`}
            data-bot={`celebration-vendors-needed-${entry.category}`}
            type="checkbox"
            className={FOCUS}
            checked={line.needed}
            onChange={(event) => onNeeded(event.target.checked)}
          />
          Needed
        </label>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{entry.detail}</p>
      <a
        href={entry.mapsUrl}
        target="_blank"
        rel="noreferrer"
        data-bot={`celebration-vendors-maps-${entry.category}`}
        className={`mt-3 inline-flex min-h-11 items-center text-sm text-[var(--uml-gold)] underline decoration-[var(--uml-line)] underline-offset-4 ${FOCUS}`}
      >
        Map search for {entry.label}
      </a>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`${entry.label} status`}>
        {VENDOR_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`celebration-vendors-status-${entry.category}-${status}`}
            aria-pressed={line.status === status}
            onClick={() => onStatus(status)}
            className={chipClass(line.status === status)}
          >
            {VENDOR_STATUS_LABEL[status]}
          </button>
        ))}
      </div>
      <label
        className="mt-3 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]"
        htmlFor={`celebration-vendors-note-${entry.category}`}
      >
        Organizer note
        <textarea
          id={`celebration-vendors-note-${entry.category}`}
          data-bot={`celebration-vendors-note-${entry.category}`}
          className={fieldClass}
          maxLength={VENDOR_NOTE_LIMIT}
          rows={2}
          value={line.note}
          autoComplete="off"
          placeholder="Timing, lead, or what the group is bringing"
          onChange={(event) => onNote(event.target.value)}
        />
      </label>
    </article>
  );
}
