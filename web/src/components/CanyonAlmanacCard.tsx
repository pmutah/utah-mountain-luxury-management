import * as React from 'react';
import { BookOpen, Bookmark, Copy, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  ALMANAC_AUDIENCES,
  ALMANAC_TOPIC_FILTERS,
  AUDIENCE_LABEL,
  CARD_KICKER,
  CARD_TITLE,
  COPY_BUTTON_LABEL,
  RESET_BUTTON_LABEL,
  SAVE_BUTTON_LABEL,
  SAVED_BUTTON_LABEL,
  TOPIC_LABEL,
  almanacIntro,
  audiencePrompt,
  chaptersFor,
  emptyAlmanacMemory,
  firesideSheet,
  loadAlmanacMemory,
  readingSpot,
  resetAlmanacBookmarks,
  resolveAlmanacHouse,
  saveAlmanacMemory,
  scrubAlmanacNote,
  toggleAlmanacBookmark,
  topicMix,
  topicMixLabel,
  type AlmanacAudience,
  type AlmanacHouse,
  type AlmanacMemory,
  type AlmanacStorage,
  type AlmanacTopic,
  type TopicMixBar,
} from '../lib/canyon-almanac';

/**
 * Alpine Pine reads the tokens on :root.
 * Fresh Snow reads the same tokens on html[data-theme="snow"].
 * The card stays a lodge fireside book in both themes.
 */
const CARD_CSS = `
[data-bot="canyon-almanac-card"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 55% at 0% 0%, color-mix(in srgb, var(--uml-gold) 18%, transparent), transparent 48%),
    radial-gradient(70% 45% at 100% 0%, color-mix(in srgb, var(--uml-glacier) 22%, transparent), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="canyon-almanac-card"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 55% at 0% 0%, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 48%),
    radial-gradient(70% 45% at 100% 0%, color-mix(in srgb, var(--uml-glacier) 16%, transparent), transparent 46%),
    var(--uml-card);
}
[data-bot="canyon-almanac-card"] .canyon-well {
  background: color-mix(in srgb, var(--uml-bg) 88%, var(--uml-card));
  border: 1px solid var(--uml-line);
}
[data-bot="canyon-almanac-card"] .canyon-nook {
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 72%),
    var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="canyon-almanac-card"] .canyon-callout {
  background: color-mix(in srgb, var(--uml-gold) 10%, var(--uml-card));
  border-left: 3px solid var(--uml-gold);
}
[data-bot="canyon-almanac-card"] a:focus-visible,
[data-bot="canyon-almanac-card"] button:focus-visible,
[data-bot="canyon-almanac-card"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="canyon-almanac-card"] *,
  [data-bot="canyon-almanac-card"] *::before,
  [data-bot="canyon-almanac-card"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipOn =
  'min-h-[44px] rounded-full bg-[var(--uml-gold)] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const chipIdle =
  'min-h-[44px] rounded-full border border-[var(--uml-line)] bg-transparent px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-muted)]';

export type CanyonAlmanacCardProps = { house?: HouseId | 'together' };

function browserStorage(): AlmanacStorage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function TopicMixChart({ bars, active }: { bars: readonly TopicMixBar[]; active: AlmanacTopic }) {
  const width = 640;
  const height = 220;
  const padX = 12;
  const padTop = 16;
  const padBottom = 36;
  const plotH = height - padTop - padBottom;
  const slot = (width - padX * 2) / bars.length;
  const barW = Math.min(46, slot * 0.42);
  const max = Math.max(1, ...bars.map((bar) => bar.count));
  const baseline = padTop + plotH;
  const label = topicMixLabel(bars);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full"
      role="img"
      aria-label={label}
      data-bot="canyon-topic-mix"
    >
      <title>{label}</title>
      <line x1={padX} y1={baseline} x2={width - padX} y2={baseline} stroke="var(--uml-line)" />
      {bars.map((bar, index) => {
        const x = padX + index * slot + (slot - barW) / 2;
        const goldH = Math.max(4, (bar.count / max) * plotH);
        const selected = active === 'all' || active === bar.topic;
        return (
          <g key={bar.topic} data-bot="canyon-topic-bar" data-topic={bar.topic} data-count={bar.count}>
            <rect
              x={x}
              y={padTop}
              width={barW}
              height={plotH}
              rx={8}
              fill="var(--uml-glacier)"
              opacity={selected ? 0.35 : 0.2}
            />
            <rect x={x} y={baseline - goldH} width={barW} height={goldH} rx={8} fill="var(--uml-gold)" opacity={selected ? 1 : 0.45}>
              <title>{`${bar.label}: ${bar.count}`}</title>
            </rect>
            <text x={x + barW / 2} y={height - 12} textAnchor="middle" fontSize="11" fill="var(--uml-ink)">
              {bar.shortLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Fireside almanac for Provo Canyon, Mount Timpanogos, and the Wasatch back.
 * The reading nook follows the house. Saved chapters and the group note stay on this device.
 */
export function CanyonAlmanacCard({ house: houseProp }: CanyonAlmanacCardProps) {
  const house = resolveAlmanacHouse(houseProp);
  const [topic, setTopic] = React.useState<AlmanacTopic>('all');
  const [audience, setAudience] = React.useState<AlmanacAudience>('fireside_all_ages');
  const [memory, setMemory] = React.useState<AlmanacMemory>(() => emptyAlmanacMemory(house));
  const [ready, setReady] = React.useState<AlmanacHouse | null>(null);
  const [notice, setNotice] = React.useState('');
  const sheetRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setMemory(loadAlmanacMemory(browserStorage(), house));
    setReady(house);
    setNotice('');
  }, [house]);

  React.useEffect(() => {
    if (ready !== house || memory.house !== house) return;
    saveAlmanacMemory(browserStorage(), memory);
  }, [house, memory, ready]);

  const shown = memory.house === house ? memory : emptyAlmanacMemory(house);
  const spot = readingSpot(house);
  const bars = React.useMemo(() => topicMix(), []);
  const chapters = chaptersFor(topic);
  const sheet = firesideSheet({
    house,
    topic,
    audience,
    chapterIds: shown.chapterIds,
    note: shown.note,
  });

  function toggleSaved(id: string) {
    setNotice('');
    setMemory((current) => toggleAlmanacBookmark(current.house === house ? current : emptyAlmanacMemory(house), id));
  }

  function onNote(value: string) {
    setNotice('');
    setMemory((current) => {
      const base = current.house === house ? current : emptyAlmanacMemory(house);
      return { ...base, note: scrubAlmanacNote(house, value) };
    });
  }

  function resetSaved() {
    setNotice('');
    setMemory(resetAlmanacBookmarks(browserStorage(), house));
  }

  async function copySheet() {
    const text = sheet.text;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(text);
      setNotice('Copied. The fireside sheet is on the clipboard.');
    } catch {
      const node = sheetRef.current;
      if (node) {
        node.focus();
        node.select();
      }
      setNotice('Clipboard missed. The sheet below is selected so you can copy it.');
    }
  }

  return (
    <section
      id="canyon-almanac-card"
      data-bot="canyon-almanac-card"
      data-house={house}
      data-topic={topic}
      data-audience={audience}
      className="overflow-hidden rounded-[28px] text-[var(--uml-ink)]"
      aria-labelledby="canyon-almanac-title"
    >
      <style>{CARD_CSS}</style>
      <div className="border-b border-[var(--uml-line)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
          <BookOpen className="h-3.5 w-3.5" aria-hidden />
          {CARD_KICKER}
        </div>
        <h2 id="canyon-almanac-title" className="font-display mt-2 text-4xl leading-tight text-[var(--uml-ink)] sm:text-5xl">
          {CARD_TITLE}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-house-name">
          {sheet.houseLabel}
        </p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="canyon-intro">
          {almanacIntro(house)}
        </p>
      </div>

      <div className="space-y-6 px-5 py-6 sm:px-8">
        <article className="canyon-nook rounded-[24px] px-4 py-4 sm:px-5" data-bot="canyon-reading-spot" data-house={house}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Fireside reading nook</p>
          <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{spot.headline}</h3>
          <p className="mt-2 text-sm font-medium text-[var(--uml-ink)]">{spot.place}</p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{spot.detail}</p>
        </article>

        <figure className="canyon-well rounded-[24px] px-3 py-4 sm:px-4">
          <figcaption className="px-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
            Topic mix
          </figcaption>
          <p className="px-2 pt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
            Gold bars count the chapters. Glacier tracks give every topic the same scale.
          </p>
          <TopicMixChart bars={bars} active={topic} />
        </figure>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Story topic">
          {ALMANAC_TOPIC_FILTERS.map((id) => (
            <button
              key={id}
              type="button"
              className={topic === id ? chipOn : chipIdle}
              data-bot="canyon-topic"
              data-topic={id}
              aria-pressed={topic === id}
              onClick={() => {
                setNotice('');
                setTopic(id);
              }}
            >
              {TOPIC_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Reading mode">
          {ALMANAC_AUDIENCES.map((id) => (
            <button
              key={id}
              type="button"
              className={audience === id ? chipOn : chipIdle}
              data-bot="canyon-audience"
              data-audience={id}
              aria-pressed={audience === id}
              onClick={() => {
                setNotice('');
                setAudience(id);
              }}
            >
              {AUDIENCE_LABEL[id]}
            </button>
          ))}
        </div>

        <p className="text-sm text-[var(--uml-muted)]" data-bot="canyon-saved-count">
          {shown.chapterIds.length} saved for {sheet.houseLabel}.
        </p>

        <ul className="space-y-4">
          {chapters.map((chapter) => {
            const on = shown.chapterIds.includes(chapter.id);
            const prompt = audiencePrompt(chapter, audience);
            return (
              <li key={chapter.id}>
                <article
                  className="canyon-well rounded-[24px] px-4 py-4 sm:px-5"
                  data-bot="canyon-chapter"
                  data-chapter={chapter.id}
                  data-topic={chapter.topic}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                    {TOPIC_LABEL[chapter.topic]}
                  </p>
                  <h3 className="font-display mt-1 text-2xl leading-tight text-[var(--uml-ink)]">{chapter.title}</h3>
                  <p className="canyon-callout mt-3 rounded-r-2xl px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-prompt" data-audience={audience}>
                    <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
                      {AUDIENCE_LABEL[audience]}
                    </span>
                    {prompt}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a
                      href={chapter.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-bot="canyon-maps"
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--uml-ink)] underline decoration-[var(--uml-gold)] underline-offset-4"
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      Map search: {chapter.mapsQuery}
                    </a>
                    <button
                      type="button"
                      className={on ? chipOn : chipIdle}
                      data-bot="canyon-bookmark"
                      data-chapter={chapter.id}
                      data-saved={on ? 'yes' : 'no'}
                      aria-pressed={on}
                      aria-label={on ? `Remove ${chapter.title} from tonight` : `Save ${chapter.title} for tonight`}
                      onClick={() => toggleSaved(chapter.id)}
                    >
                      <Bookmark
                        className={on ? 'mr-2 inline h-3.5 w-3.5 fill-[var(--uml-gold-ink)]' : 'mr-2 inline h-3.5 w-3.5'}
                        aria-hidden="true"
                      />
                      {on ? SAVED_BUTTON_LABEL : SAVE_BUTTON_LABEL}
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>

        <div className="canyon-well rounded-[24px] px-4 py-4 sm:px-5">
          <label htmlFor="canyon-almanac-note" className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
            Group memory
          </label>
          <textarea
            id="canyon-almanac-note"
            rows={4}
            value={shown.note}
            data-bot="canyon-note"
            aria-label="Group memory note"
            placeholder="A quiet memory from the fireside or the drive."
            onChange={(event) => onNote(event.target.value)}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className={chipOn} data-bot="canyon-copy" onClick={() => void copySheet()}>
              <Copy className="mr-2 inline h-3.5 w-3.5" aria-hidden="true" />
              {COPY_BUTTON_LABEL}
            </button>
            <button type="button" className={chipIdle} data-bot="canyon-reset" onClick={resetSaved}>
              {RESET_BUTTON_LABEL}
            </button>
          </div>
          {notice ? (
            <p className="mt-3 text-sm text-[var(--uml-gold)]" aria-live="polite" data-bot="canyon-copy-state">
              {notice}
            </p>
          ) : null}
          <label htmlFor="canyon-almanac-sheet" className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-muted)]">
            {sheet.title}
          </label>
          <textarea
            id="canyon-almanac-sheet"
            ref={sheetRef}
            readOnly
            spellCheck={false}
            rows={12}
            value={sheet.text}
            data-bot="canyon-sheet"
            aria-label="Fireside almanac and drive-notes sheet"
            onFocus={(event) => event.currentTarget.select()}
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-3 text-sm leading-relaxed text-[var(--uml-ink)]"
          />
        </div>
      </div>
    </section>
  );
}
