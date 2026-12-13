import { useEffect, useState } from 'react';
import {
  fetchLiveOffers,
  formatOfferWindow,
  HOLD_DATES_CTA,
  OFFER_HOUSE_LABEL,
  type FetchLiveOffersOptions,
  type LiveOfferCard,
  type LiveOfferDatePick,
  type OfferHouseFilter,
} from '../lib/live-offers-client';

/**
 * Event weeks and shoulder-season windows the offer desk has actually published.
 * Renders nothing until at least one active card verifies. No skeleton, no sample stay.
 */

type LiveEventOffersStripProps = {
  house?: OfferHouseFilter;
  onPickDates?: (pick: LiveOfferDatePick) => void;
};

function offerTitle(card: LiveOfferCard): string {
  return card.headline || card.subheadline || card.eventContext;
}

function OfferCard({
  card,
  onPickDates,
}: {
  card: LiveOfferCard;
  onPickDates?: (pick: LiveOfferDatePick) => void;
}) {
  const title = offerTitle(card);
  const deck = card.headline && card.subheadline && card.subheadline !== title ? card.subheadline : '';
  const context = card.eventContext && card.eventContext !== title && card.eventContext !== deck ? card.eventContext : '';
  const notes = card.highlights.filter(
    (line) => line !== title && line !== deck && line !== context && line !== card.promoLabel,
  );
  const windowLabel = formatOfferWindow(card.checkIn, card.checkOut);
  const nightLabel = card.nights === 1 ? '1 night' : `${card.nights} nights`;

  return (
    <li
      className="min-w-0"
      data-bot="live-event-offer"
      data-house={card.house}
      data-slug={card.slug}
      data-check-in={card.checkIn}
      data-check-out={card.checkOut}
      data-nights={card.nights}
    >
      <article className="uml-panel flex h-full flex-col rounded-3xl p-6 shadow-[var(--uml-shadow)] md:p-7">
        <p className="uml-kicker text-[var(--uml-gold)]">
          {OFFER_HOUSE_LABEL[card.house]}
          {card.wing ? ` · ${card.wing}` : ''}
        </p>
        {card.eyebrow ? (
          <p className="mt-3 text-[11px] tracking-[0.18em] text-[var(--uml-glacier)] uppercase">{card.eyebrow}</p>
        ) : null}
        <h3 className="mt-3 font-display text-3xl leading-tight text-[var(--uml-ink)]">{title}</h3>
        {deck ? <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{deck}</p> : null}
        {windowLabel ? (
          <p className="uml-num mt-5 text-sm text-[var(--uml-glacier)]">
            <time dateTime={card.checkIn}>{windowLabel}</time>
            <span className="text-[var(--uml-muted)]">{` · ${nightLabel}`}</span>
          </p>
        ) : null}
        {context ? <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]">{context}</p> : null}
        {notes.length > 0 ? (
          <ul className="m-0 mt-4 list-none space-y-2 p-0 text-sm text-[var(--uml-muted)]">
            {notes.map((line) => (
              <li key={line} className="flex gap-2">
                <span aria-hidden="true" className="text-[var(--uml-gold)]">
                  ·
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {card.promoLabel ? <p className="mt-4 text-sm text-[var(--uml-ink)]">{card.promoLabel}</p> : null}
        <div className="mt-auto pt-6">
          <a
            href={card.href}
            data-bot="live-event-offer-hold"
            data-house={card.house}
            data-check-in={card.checkIn}
            data-check-out={card.checkOut}
            className="uml-gold-btn inline-flex min-h-11 w-full items-center justify-center rounded-full px-5 py-3 text-center text-sm sm:w-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]"
            onClick={() => {
              onPickDates?.({ house: card.house, checkIn: card.checkIn, checkOut: card.checkOut });
            }}
          >
            {HOLD_DATES_CTA}
          </a>
        </div>
      </article>
    </li>
  );
}

export function LiveEventOffersStrip({ house = 'all', onPickDates }: LiveEventOffersStripProps) {
  const [loaded, setLoaded] = useState<{ house: OfferHouseFilter; offers: LiveOfferCard[] } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    const request: FetchLiveOffersOptions = { house, signal: controller.signal };
    void fetchLiveOffers(request).then((offers) => {
      if (live) setLoaded({ house, offers });
    });
    return () => {
      live = false;
      controller.abort();
    };
  }, [house]);

  const offers = loaded?.house === house ? loaded.offers : [];
  if (offers.length === 0) return null;

  const scope = house === 'all' ? 'Utah calendar' : OFFER_HOUSE_LABEL[house];

  return (
    <section
      data-bot="live-event-offers-strip"
      data-uml="live-event-offers"
      data-house={house}
      data-count={offers.length}
      aria-label="Utah event and shoulder-season direct stays"
      className="mx-auto w-full max-w-6xl border-t border-[var(--uml-line)] pt-10 text-[var(--uml-ink)]"
    >
      <p className="uml-kicker text-[var(--uml-gold)]">{scope}</p>
      <h2 className="mt-2 max-w-xl font-display text-4xl leading-tight text-[var(--uml-ink)] md:text-5xl">
        Events and shoulder season
      </h2>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Direct-stay invitations from the live offer desk. These are the windows it published. The house page holds
        the dates. No card is taken here.
      </p>
      <ul className={`m-0 mt-8 grid list-none gap-5 p-0 ${offers.length > 1 ? 'md:grid-cols-2' : ''}`}>
        {offers.map((card) => (
          <OfferCard key={`${card.house}-${card.slug}-${card.checkIn}-${card.checkOut}`} card={card} onPickDates={onPickDates} />
        ))}
      </ul>
    </section>
  );
}
