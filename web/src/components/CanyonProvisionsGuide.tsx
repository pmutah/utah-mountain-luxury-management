import { useEffect, useMemo, useState } from 'react';
import { Copy, ExternalLink, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  PARTY_SIZE_LABEL,
  PARTY_SIZES,
  PROVISION_HOUSE_LABEL,
  PROVISION_LIST_HEADING,
  PROVISION_MISSION_LABEL,
  PROVISION_MISSIONS,
  SUNDAY_HOURS_REMINDER,
  buildProvisionList,
  closestHouse,
  googleMapsSearchUrl,
  provisionPicks,
  provisionSortLine,
  provisionSourceLabel,
  type PartySize,
  type ProvisionMission,
  type ProvisionStop,
} from '../lib/canyon-provisions';

function chipClass(active: boolean): string {
  return active
    ? 'rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--uml-gold-ink)]'
    : 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

/**
 * Editorial coffee, bakery, grocery, and picnic guide.
 * Minutes on each card are published planning figures. The copy block is a stocking list.
 */
export function CanyonProvisionsGuide({ house }: { house?: HouseId | 'together' }) {
  const [mission, setMission] = useState<ProvisionMission | 'all'>('all');
  const [party, setParty] = useState<PartySize | 'all'>('all');
  const [copyState, setCopyState] = useState<string | null>(null);

  useEffect(() => {
    setCopyState(null);
  }, [house, mission, party]);

  const list = useMemo(
    () => buildProvisionList({ house, mission, party }),
    [house, mission, party],
  );

  async function copyList() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(list.text);
      setCopyState('Copied. Paste the House Stocking & Coffee Run List into a note.');
    } catch {
      setCopyState('Copy did not run. Select the list below and copy it from there.');
    }
  }

  return (
    <section
      data-bot="canyon-provisions-guide"
      data-house={house ?? 'all'}
      data-mission={mission}
      data-party={party}
      className="rounded-[28px] border border-[var(--uml-line)] bg-[var(--uml-card)] p-5 text-[var(--uml-ink)] shadow-[var(--uml-shadow)] sm:p-7"
      aria-labelledby="canyon-provisions-title"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
        Canyon provisions
      </p>
      <h2 id="canyon-provisions-title" className="font-display mt-2 text-4xl text-[var(--uml-ink)]">
        Morning coffee, a picnic bakery, and the full-house run
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Coffee, pastry, groceries, and a trail picnic for the River House, the Ranch House, the Lindon
        House, or the Ranch and River together. Choose the errand and the party. The group shops.
      </p>
      {list.setting ? (
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-provisions-setting">
          {list.setting}
        </p>
      ) : null}
      {list.kitchen ? (
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="canyon-provisions-kitchen">
          {list.kitchen}
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="canyon-provisions-disclaimer">
        {SUNDAY_HOURS_REMINDER}
      </p>
      <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="canyon-provisions-sort">
        {provisionSortLine(house)} Minutes are planning figures, not live traffic. This guide has no store prices.
      </p>

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Provisioning missions">
        <button
          type="button"
          aria-pressed={mission === 'all'}
          data-bot="canyon-provisions-mission-all"
          onClick={() => setMission('all')}
          className={chipClass(mission === 'all')}
        >
          All
        </button>
        {PROVISION_MISSIONS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={mission === id}
            data-bot={`canyon-provisions-mission-${id}`}
            onClick={() => setMission(id)}
            className={chipClass(mission === id)}
          >
            {PROVISION_MISSION_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Party size">
        <button
          type="button"
          aria-pressed={party === 'all'}
          data-bot="canyon-provisions-party-all"
          onClick={() => setParty('all')}
          className={chipClass(party === 'all')}
        >
          Any party
        </button>
        {PARTY_SIZES.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={party === id}
            data-bot={`canyon-provisions-party-${id}`}
            onClick={() => setParty(id)}
            className={chipClass(party === id)}
          >
            {PARTY_SIZE_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-3">
        {list.stops.map((stop) => (
          <ProvisionCard key={stop.id} stop={stop} house={house} mission={mission} party={party} />
        ))}
        {list.stops.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]" data-bot="canyon-provisions-empty">
            Nothing in this filter. Clear a chip and try again.
          </p>
        ) : null}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="canyon-provisions-copy"
          onClick={() => void copyList()}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]"
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy Provisioning List
        </button>
        <span className="text-xs text-[var(--uml-muted)]">
          {list.stops.length === 1 ? '1 stop on this list.' : `${list.stops.length} stops on this list.`}
        </span>
      </div>
      {copyState ? (
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="canyon-provisions-copy-status" aria-live="polite">
          {copyState}
        </p>
      ) : null}

      <h3 className="font-display mt-6 text-2xl text-[var(--uml-ink)]" data-bot="canyon-provisions-heading">
        {PROVISION_LIST_HEADING}
      </h3>
      <pre
        data-bot="canyon-provisions-list"
        className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
      >
        {list.text}
      </pre>
    </section>
  );
}

function ProvisionCard({
  stop,
  house,
  mission,
  party,
}: {
  stop: ProvisionStop;
  house?: HouseId | 'together';
  mission: ProvisionMission | 'all';
  party: PartySize | 'all';
}) {
  const picks = provisionPicks(stop, { mission, party });
  const globalClosest = closestHouse(stop);
  const missionLine = picks
    .map((pick) => PROVISION_MISSION_LABEL[pick.mission])
    .filter((label, index, all) => all.indexOf(label) === index)
    .join(' · ');

  return (
    <article
      data-bot="canyon-provisions-stop"
      data-stop={stop.id}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
    >
      <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">{missionLine}</p>
      <h3 className="font-display mt-1 text-2xl text-[var(--uml-ink)]">{stop.name}</h3>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">
        {stop.area} · {stop.address}
      </p>

      <p
        data-bot="canyon-provisions-drive"
        className="mt-3 inline-flex items-start gap-2 rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-1.5 text-xs text-[var(--uml-ink)]"
      >
        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--uml-gold)]" aria-hidden />
        <DriveLine stop={stop} house={house} closest={globalClosest} />
      </p>
      <p className="mt-2 text-[11px] leading-relaxed text-[var(--uml-muted)]" data-bot="canyon-provisions-anchor">
        {provisionSourceLabel(stop)}
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-[var(--uml-muted)]">{stop.driveAnchor}</p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{stop.note}</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--uml-gold)]" data-bot="canyon-provisions-sunday">
        {stop.sundayNote}
      </p>

      <div className="mt-3 grid gap-2" data-bot="canyon-provisions-items">
        {picks.map((pick) => (
          <div key={`${pick.mission}-${pick.party}`}>
            <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)]">
              {PROVISION_MISSION_LABEL[pick.mission]} · {PARTY_SIZE_LABEL[pick.party]}
            </p>
            <ul className="mt-1 list-disc pl-4 text-sm leading-relaxed text-[var(--uml-ink)]">
              {pick.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-4 text-xs">
        <a
          href={googleMapsSearchUrl(stop.mapsQuery)}
          target="_blank"
          rel="noreferrer"
          data-bot="canyon-provisions-maps"
          data-stop={stop.id}
          className="inline-flex items-center gap-1 text-[var(--uml-gold)] underline"
        >
          Google Maps
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
        {stop.website ? (
          <a
            href={stop.website}
            target="_blank"
            rel="noreferrer"
            data-bot="canyon-provisions-site"
            data-stop={stop.id}
            className="inline-flex items-center gap-1 text-[var(--uml-gold)] underline"
          >
            Official site
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : null}
      </div>
    </article>
  );
}

function DriveLine({
  stop,
  house,
  closest,
}: {
  stop: ProvisionStop;
  house?: HouseId | 'together';
  closest: HouseId;
}) {
  if (house === 'together') {
    const nearer = closestHouse(stop, 'together');
    return (
      <span>
        {stop.minutes.river} min from the River House · {stop.minutes.ranch} min from the Ranch House · Nearer:{' '}
        {PROVISION_HOUSE_LABEL[nearer]}
      </span>
    );
  }
  if (house) {
    const fromHere = `${stop.minutes[house]} min planning drive from ${PROVISION_HOUSE_LABEL[house]}`;
    if (house === closest) return <span>{fromHere}</span>;
    return (
      <span>
        {fromHere}
        {' · '}
        Closest house: {PROVISION_HOUSE_LABEL[closest]} · {stop.minutes[closest]} min planning drive
      </span>
    );
  }
  return (
    <span>
      Closest house: {PROVISION_HOUSE_LABEL[closest]} · {stop.minutes[closest]} min planning drive
    </span>
  );
}
