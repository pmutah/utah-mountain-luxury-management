import { useEffect, useMemo, useState } from 'react';
import { Car, Copy, ExternalLink, Plane, Snowflake, Users, Zap } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  AIRPORT_SEASONS,
  AIRPORTS,
  DEFAULT_PARTY,
  MULTICAR_NOTE,
  NO_PRICE_NOTE,
  PARTY_MAX,
  PLANNING_ESTIMATE_LABEL,
  ROAD_STATUS_HONESTY,
  ROUTE_NOTE_DISCLAIMER,
  SCOPE_CHIP,
  SCOPE_LABEL,
  SEASON_LABEL,
  STALL_HONESTY,
  TRANSFER_SCOPES,
  buildGroupFlightPlan,
  compareAirports,
  defaultAirportSeason,
  drivetrainGuidance,
  evChargingNote,
  parkingNotes,
  routeUsesCanyon,
  shorterDriveSummary,
  stayClockLines,
  type AirportId,
  type AirportSeason,
  type TransferScope,
} from '../lib/airport-transfer';

function chipClass(active: boolean): string {
  return active
    ? 'rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--uml-gold-ink)]'
    : 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

/**
 * SLC versus PVU for a family carpool. Minutes are canyon-map planning figures.
 * Winter calls for AWD or 4WD. EV chargers stay on the River House catalog line.
 */
export function AirportTransferStudio({
  house,
  initialSeason,
}: {
  house?: HouseId | 'together';
  initialSeason?: 'winter' | 'spring' | 'summer' | 'fall';
}) {
  const [scope, setScope] = useState<TransferScope>(house ?? 'river');
  const [season, setSeason] = useState<AirportSeason>(initialSeason ?? defaultAirportSeason());
  const [party, setParty] = useState(DEFAULT_PARTY);
  const [copyState, setCopyState] = useState<string | null>(null);

  useEffect(() => {
    setScope(house ?? 'river');
    setCopyState(null);
  }, [house]);

  useEffect(() => {
    if (!initialSeason) return;
    setSeason(initialSeason);
    setCopyState(null);
  }, [initialSeason]);

  const comparisons = useMemo(() => compareAirports(scope), [scope]);
  const drive = useMemo(() => drivetrainGuidance(season, scope), [season, scope]);
  const charging = useMemo(() => evChargingNote(scope), [scope]);
  const parking = useMemo(() => parkingNotes(scope), [scope]);
  const shorter = useMemo(() => shorterDriveSummary(comparisons), [comparisons]);
  const clocks = useMemo(() => stayClockLines(scope), [scope]);
  const built = useMemo(() => buildGroupFlightPlan({ scope, season, party }), [scope, season, party]);

  async function copyBrief() {
    if (!built.ok) {
      setCopyState('Add a party size before copying.');
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('copy unavailable');
      await navigator.clipboard.writeText(built.plan.text);
      setCopyState('Copied. Paste it into the family group chat.');
    } catch {
      setCopyState('Copy did not run. Select the brief below and copy it from there.');
    }
  }

  return (
    <section
      data-bot="airport-transfer-studio"
      data-house={scope}
      data-season={season}
      data-party={Number.isInteger(party) ? String(party) : ''}
      data-vehicles={built.ok ? String(built.plan.vehicles) : ''}
      data-drivetrain={drive.kind}
      data-river-ev={scope === 'river' || scope === 'together' ? 'in-scope' : 'out-of-scope'}
      className="rounded-[28px] border border-[var(--uml-line)] bg-[var(--uml-card)] p-5 text-[var(--uml-ink)] shadow-[var(--uml-shadow)] sm:p-7"
      aria-labelledby="airport-transfer-title"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--uml-gold)]">
        Airport transfer
      </p>
      <h2 id="airport-transfer-title" className="mt-2 font-display text-3xl text-[var(--uml-ink)]">
        SLC and PVU for the group
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Salt Lake City International and Provo Municipal, with the published canyon-map names on the
        cards. Drive minutes and miles cover the River House, the Ranch House, the Lindon House, or
        the Ranch and River together.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="airport-stay">
        {SCOPE_LABEL[scope]}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-gold)]" data-bot="airport-honesty">
        {PLANNING_ESTIMATE_LABEL} {ROAD_STATUS_HONESTY}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="airport-prices">
        {NO_PRICE_NOTE}
      </p>

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Season">
        {AIRPORT_SEASONS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={season === id}
            data-bot={`airport-season-${id}`}
            onClick={() => {
              setSeason(id);
              setCopyState(null);
            }}
            className={chipClass(season === id)}
          >
            {SEASON_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="House">
        {TRANSFER_SCOPES.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={scope === id}
            data-bot={`airport-house-${id}`}
            onClick={() => {
              setScope(id);
              setCopyState(null);
            }}
            className={chipClass(scope === id)}
          >
            {SCOPE_CHIP[id]}
          </button>
        ))}
      </div>

      <div
        className="mt-5 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
        data-bot="airport-vehicles"
      >
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
          <Users className="h-3.5 w-3.5" aria-hidden />
          Party and vehicles
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-bot="airport-party-dec"
            aria-label="Fewer guests"
            onClick={() => {
              setCopyState(null);
              setParty((current) => Math.max(1, (Number.isInteger(current) ? current : 1) - 1));
            }}
            className={chipClass(false)}
          >
            Fewer
          </button>
          <label className="text-sm text-[var(--uml-muted)]" htmlFor="airport-party">
            Guests
          </label>
          <input
            id="airport-party"
            data-bot="airport-transfer-party"
            type="number"
            inputMode="numeric"
            min={1}
            max={PARTY_MAX}
            value={Number.isInteger(party) ? party : ''}
            onChange={(event) => {
              const raw = event.target.value;
              setCopyState(null);
              if (raw.trim() === '') {
                setParty(Number.NaN);
                return;
              }
              setParty(Number(raw));
            }}
            className="w-20 rounded-full border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 py-2 text-center text-sm text-[var(--uml-ink)]"
          />
          <button
            type="button"
            data-bot="airport-party-inc"
            aria-label="More guests"
            onClick={() => {
              setCopyState(null);
              setParty((current) => Math.min(PARTY_MAX, (Number.isInteger(current) ? current : 0) + 1));
            }}
            className={chipClass(false)}
          >
            More
          </button>
        </div>
        {built.ok ? (
          <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-[var(--uml-ink)]">
            <Car className="mt-0.5 h-4 w-4 shrink-0 text-[var(--uml-gold)]" aria-hidden />
            <span>{built.plan.seating}</span>
          </p>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="airport-transfer-error">
            {built.reason}
          </p>
        )}
        {built.ok && built.plan.vehicles > 1 ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="airport-multicar">
            {MULTICAR_NOTE}
          </p>
        ) : null}
      </div>

      {drive.kind === 'awd-4wd' ? (
        <aside
          data-bot="airport-winter-awd"
          data-awd="yes"
          className="mt-4 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] p-4"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
            <Snowflake className="h-3.5 w-3.5" aria-hidden />
            Winter drivetrain
          </p>
          <p className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{drive.headline}</p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{drive.body}</p>
          {drive.routeContext ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="airport-route-context">
              {drive.routeContext}
            </p>
          ) : null}
          {drive.citations.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--uml-muted)]">
              {drive.citations.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
        </aside>
      ) : (
        <aside
          data-bot="airport-mild-drive"
          data-awd="no"
          className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
        >
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
            <Car className="h-3.5 w-3.5" aria-hidden />
            Seasonal drivetrain
          </p>
          <p className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{drive.headline}</p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{drive.body}</p>
        </aside>
      )}

      <aside
        data-bot="airport-ev"
        className="mt-4 rounded-2xl border border-[var(--uml-glacier)] bg-[var(--uml-surface-2)] p-4"
      >
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-glacier)]">
          <Zap className="h-3.5 w-3.5" aria-hidden />
          EV charging
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{charging}</p>
      </aside>

      <div className="mt-5 grid gap-4 md:grid-cols-2" aria-label="Airport comparison">
        {AIRPORTS.map((id) => (
          <AirportCard key={id} id={id} comparisons={comparisons} />
        ))}
      </div>

      <div
        className="mt-4 rounded-2xl border border-[var(--uml-line)] p-4"
        data-bot="airport-shorter-summary"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
          Shorter published drive
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">{shorter}</p>
        {comparisons.length > 1
          ? comparisons.map((row) => (
              <p key={row.house} className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
                {row.summary}
              </p>
            ))
          : null}
      </div>

      <div className="mt-4" data-bot="airport-parking">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">Parking</p>
        {parking.map((note) => (
          <div key={note.house} className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">
            <p>{note.guide ? `${note.houseName}: ${note.guide}` : `${note.houseName}: no published parking line is on this plan.`}</p>
            {note.catalog.length > 0 ? (
              <p className="text-[var(--uml-muted)]">Catalog: {note.catalog.join('; ')}.</p>
            ) : null}
          </div>
        ))}
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{STALL_HONESTY}</p>
      </div>

      <div className="mt-4 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="airport-clocks">
        {clocks.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="airport-transfer-copy"
          onClick={() => void copyBrief()}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]"
        >
          <Copy className="h-4 w-4" aria-hidden />
          Copy Travel Brief
        </button>
        <span className="text-xs text-[var(--uml-muted)]">Paste this into the family group chat.</span>
      </div>
      {copyState ? (
        <p className="mt-2 text-sm text-[var(--uml-ink)]" data-bot="airport-transfer-copy-status" aria-live="polite">
          {copyState}
        </p>
      ) : null}
      <pre
        data-bot="airport-transfer-brief"
        className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
      >
        {built.ok ? built.plan.text : built.reason}
      </pre>
    </section>
  );
}

function AirportCard({
  id,
  comparisons,
}: {
  id: AirportId;
  comparisons: ReturnType<typeof compareAirports>;
}) {
  const sample = comparisons[0]?.[id];
  if (!sample) return null;
  const shorter = comparisons.length > 0 && comparisons.every((row) => row.shorter === id);
  return (
    <article
      data-bot={`airport-card-${id}`}
      data-shorter={shorter ? 'yes' : 'no'}
      className={
        shorter
          ? 'rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] p-4'
          : 'rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4'
      }
    >
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]">
        <Plane className="h-3.5 w-3.5" aria-hidden />
        {sample.code}
      </p>
      <h3 className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{sample.publishedLabel}</h3>
      <p className="text-sm text-[var(--uml-muted)]">{sample.commonName}</p>
      {shorter ? (
        <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]" data-bot="airport-shorter-badge">
          Shorter published drive
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-ink)]">{PLANNING_ESTIMATE_LABEL}</p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
        Published route note: {sample.publishedRouteNote}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{ROUTE_NOTE_DISCLAIMER}</p>
      <div className="mt-4 space-y-4">
        {comparisons.map((row) => {
          const leg = row[id];
          return (
            <div
              key={leg.house}
              data-bot={`airport-leg-${id}-${leg.house}`}
              data-canyon={routeUsesCanyon(leg.route) ? 'yes' : 'no'}
              data-minutes={leg.minutes}
              data-miles={leg.miles}
            >
              <p className="text-sm text-[var(--uml-ink)]">{leg.houseName}</p>
              <p className="uml-num font-display text-3xl text-[var(--uml-ink)]">{leg.minutes} min</p>
              <p className="uml-num text-sm text-[var(--uml-muted)]">{leg.miles} mi</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{leg.route}</p>
              <a
                href={leg.directionsUrl}
                target="_blank"
                rel="noreferrer"
                data-bot={`airport-directions-${id}-${leg.house}`}
                className="mt-2 inline-flex items-center gap-1 text-sm text-[var(--uml-gold)]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                Directions
              </a>
            </div>
          );
        })}
      </div>
    </article>
  );
}
