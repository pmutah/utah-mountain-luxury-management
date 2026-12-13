import * as React from 'react';
import type { HouseId } from '../lib/market/types';
import {
  MOBILITY_DISCLAIMER,
  MOBILITY_HOUSE_NAME,
  MOBILITY_HOUSES,
  MOBILITY_LENSES,
  mobilityGuide,
  mobilityQuestion,
  type MobilityLens,
  type ZoneKind,
} from '../lib/mobility-guide';

const TONE: Record<ZoneKind, { label: string; background: string }> = {
  quiet: {
    label: 'Quiet sleep',
    background: 'color-mix(in srgb, var(--uml-glacier) 22%, var(--uml-card))',
  },
  social: {
    label: 'Social / gathering',
    background: 'color-mix(in srgb, var(--uml-gold) 18%, var(--uml-card))',
  },
  outdoor: {
    label: 'Outdoor / parking',
    background: 'color-mix(in srgb, var(--uml-success) 16%, var(--uml-card))',
  },
};

function askNora(question: string) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const scrollBehavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
  const field = document.querySelector<HTMLTextAreaElement | HTMLInputElement>('[data-bot="stay-concierge-input"]');
  if (field) {
    const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(field, question);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
    field.scrollIntoView({ behavior: scrollBehavior, block: 'center' });
    return;
  }
  window.dispatchEvent(new CustomEvent('uml-ask-nora', { detail: { question } }));
  document.querySelector('[data-bot="multigen-nora-question"]')?.scrollIntoView({ behavior: scrollBehavior, block: 'center' });
}

function pillStyle(on: boolean): { background: string; color: string; borderColor: string } {
  if (on) {
    return { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' };
  }
  return { background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' };
}

export function MultiGenMobilityMap({ house: initialHouse }: { house: HouseId }) {
  const [override, setOverride] = React.useState<HouseId | null>(null);
  const [lens, setLens] = React.useState<MobilityLens>('grandparents');
  const house = override ?? initialHouse;
  const guide = mobilityGuide(house);
  const brief = guide.lenses.find((entry) => entry.lens === lens) ?? guide.lenses[0]!;
  const focus = MOBILITY_LENSES.find((entry) => entry.id === lens)?.focus ?? '';
  const question = mobilityQuestion(house, lens);

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="multigen-mobility-map"
      data-house={house}
      data-lens={lens}
    >
      <p className="uml-kicker">Family mobility</p>
      <h2 className="font-display mt-1 text-3xl">Multi-generational mobility</h2>
      <p className="mt-2 max-w-2xl text-sm" style={{ color: 'var(--uml-muted)' }}>
        Where quiet bedrooms sit, where the group gathers, and what the listing says about yards, water, work, and
        parking. Listing overnight capacity is {guide.sleeps}. {guide.bedroomsLine}
      </p>
      <p className="mt-3 text-sm" data-bot="multigen-disclaimer">
        {MOBILITY_DISCLAIMER}
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="House">
        {MOBILITY_HOUSES.map((id) => (
          <button
            key={id}
            type="button"
            className="rounded-full border px-3 py-2 text-sm"
            style={pillStyle(id === house)}
            aria-pressed={id === house}
            data-bot={`multigen-house-${id}`}
            onClick={() => setOverride(id)}
          >
            {MOBILITY_HOUSE_NAME[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Traveler lens">
        {MOBILITY_LENSES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className="rounded-full border px-3 py-2 text-sm"
            style={pillStyle(entry.id === lens)}
            aria-pressed={entry.id === lens}
            data-bot={`multigen-lens-${entry.id}`}
            onClick={() => setLens(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm" data-bot="multigen-lens-focus" style={{ color: 'var(--uml-muted)' }}>
        {focus}
      </p>

      <ul className="mt-4 flex flex-wrap gap-3 text-xs" data-bot="multigen-legend">
        {(Object.keys(TONE) as ZoneKind[]).map((kind) => (
          <li key={kind} className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-full border" style={{ background: TONE[kind].background, borderColor: 'var(--uml-line)' }} />
            {TONE[kind].label}
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-4" data-bot="multigen-zone-map" role="group" aria-label={`Floor by floor zones for ${guide.name}`}>
        {guide.bands.map((band) => (
          <div key={band.level}>
            <p className="uml-kicker">{band.level}</p>
            <div className="mt-2 grid gap-2 md:grid-cols-3">
              {(['quiet', 'social', 'outdoor'] as const).map((kind) => {
                const items = band[kind];
                return (
                  <div key={kind} className="grid gap-2">
                    {items.length === 0 ? (
                      <p className="rounded-2xl border border-dashed px-3 py-3 text-sm" style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-muted)' }}>
                        Nothing published in {TONE[kind].label.toLowerCase()} on this level.
                      </p>
                    ) : (
                      items.map((zone) => {
                        const fit = zone.lenses.includes(lens);
                        return (
                          <article
                            key={zone.id}
                            className="rounded-2xl border p-3"
                            data-bot={`multigen-zone-${zone.id}`}
                            data-kind={zone.kind}
                            data-fit={fit ? 'yes' : 'no'}
                            style={{
                              background: TONE[kind].background,
                              borderColor: fit ? 'var(--uml-gold)' : 'var(--uml-line)',
                              boxShadow: fit ? 'inset 0 0 0 1px var(--uml-gold)' : undefined,
                              color: 'var(--uml-ink)',
                            }}
                          >
                            <p className="uml-kicker">{zone.kicker ?? TONE[kind].label}</p>
                            <h3 className="font-display text-2xl">{zone.title}</h3>
                            <p className="text-sm" style={{ color: 'var(--uml-muted)' }}>
                              {zone.detail}
                            </p>
                            {fit ? (
                              <p className="mt-2 text-xs" style={{ color: 'var(--uml-gold)' }}>
                                Highlighted for this lens
                              </p>
                            ) : null}
                          </article>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border p-4" style={{ borderColor: 'var(--uml-line)' }} data-bot="multigen-notes">
        <p className="uml-kicker">{brief.label}</p>
        <ul className="mt-2 grid gap-2 text-sm">
          {brief.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        {brief.unpublished.length > 0 ? (
          <div className="mt-3">
            <p className="uml-kicker">Not on the listing</p>
            <ul className="mt-2 grid gap-2 text-sm" data-bot="multigen-gaps">
              {brief.unpublished.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="mt-4 text-sm" data-bot="multigen-parking">
        <p className="uml-kicker">Arrival and parking</p>
        <p className="mt-2">{guide.arrival}</p>
        <p className="mt-1">{guide.parking}</p>
        <p className="mt-1" style={{ color: 'var(--uml-muted)' }}>
          {guide.parkingNote}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href="#rooms"
          className="rounded-full border px-3 py-2 text-sm"
          style={pillStyle(false)}
          data-bot="multigen-open-rooms"
        >
          Group Room Planner
        </a>
        <button
          type="button"
          className="rounded-full border px-3 py-2 text-sm"
          style={pillStyle(true)}
          data-bot="multigen-ask-nora"
          onClick={() => askNora(question)}
        >
          Ask Nora
        </button>
      </div>
      <p className="mt-3 text-sm" data-bot="multigen-nora-question" style={{ color: 'var(--uml-muted)' }}>
        {question}
      </p>
    </section>
  );
}
