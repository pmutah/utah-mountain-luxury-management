import { useEffect, useMemo, useState } from 'react';
import { Copy, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  WEDDING_ROLES,
  lodgingCapacity,
  planWedding,
  sampleParty,
  type WeddingParty,
  type WeddingRole,
  type WeddingVenueId,
} from '../lib/wedding-block';

export function WeddingBlockStudio({ house = 'compound' }: { house?: HouseId | 'compound' }) {
  const [venue, setVenue] = useState<WeddingVenueId>('sundance');
  const [party, setParty] = useState<WeddingParty>(() => sampleParty(house));
  const [copied, setCopied] = useState(false);
  const plan = useMemo(() => planWedding({ scope: house, venue, party }), [house, venue, party]);
  const active = plan.venues.find((option) => option.id === plan.venueId) ?? plan.venues[0];

  useEffect(() => {
    setParty(sampleParty(house));
    setCopied(false);
  }, [house]);

  useEffect(() => {
    if (!copied) return undefined;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  function setRole(role: WeddingRole, raw: string) {
    if (raw.trim() === '') {
      setParty((current) => ({ ...current, [role]: 0 }));
      return;
    }
    if (!/^\d+$/.test(raw.trim())) return;
    const cap = lodgingCapacity(house);
    const value = Math.min(Number(raw.trim()), cap);
    setParty((current) => ({ ...current, [role]: value }));
  }

  function copyBrief() {
    void navigator.clipboard?.writeText(plan.brief).then(() => setCopied(true));
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="wedding-block-studio"
      data-house={house}
      data-venue={plan.venueId}
      data-fits={plan.fits ? 'yes' : 'no'}
      data-capacity={plan.capacity}
    >
      <p className="uml-kicker">Wedding weekend</p>
      <h2 className="font-display mt-1 text-3xl">Room-block studio</h2>
      <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
        A calm Friday-to-Sunday lodging plan for {plan.scopeLabel}. Nothing here holds a date or sends a request.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot="wedding-capacity">
        {plan.capacityLine}
      </p>

      <div className="mt-5" role="group" aria-label="Wedding venue">
        <p className="uml-kicker">Venue</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {plan.venues.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={plan.venueId === option.id}
              data-bot={`wedding-venue-${option.id}`}
              data-minutes={option.minutes}
              onClick={() => setVenue(option.id)}
              className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                plan.venueId === option.id
                  ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                  : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
              }`}
            >
              {option.name} <span className="uml-num opacity-80">{option.minutes} min</span>
            </button>
          ))}
        </div>
        {active ? (
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[var(--uml-muted)]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
            <span>
              Closest planning drive: {active.leadHouseName}, <span className="uml-num">{active.minutes}</span> minutes. {active.source}
            </span>
          </p>
        ) : null}
      </div>

      <fieldset className="mt-5" data-bot="wedding-role-planner">
        <legend className="uml-kicker">Party roles</legend>
        <div className="mt-3 grid gap-3">
          {WEDDING_ROLES.map((role) => {
            const status = plan.roles.find((item) => item.role === role.id);
            return (
              <label
                key={role.id}
                className="grid gap-2 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/45 p-3 sm:grid-cols-[minmax(0,1fr)_6rem]"
                data-bot={`wedding-role-${role.id}`}
              >
                <span>
                  <span className="block text-sm font-semibold text-[var(--uml-ink)]">{role.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--uml-muted)]">{role.hint}</span>
                  <span className="mt-1 block text-xs text-[var(--uml-ink)]">
                    {status && status.places.length > 0 ? status.places.join(', ') : 'Waiting for beds'}
                  </span>
                  {status && status.unassigned > 0 ? (
                    <span className="mt-1 block text-xs text-[var(--uml-danger)]">{status.unassigned} not assigned</span>
                  ) : null}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={plan.capacity}
                  step={1}
                  value={party[role.id]}
                  aria-label={`${role.label} guests`}
                  onChange={(event) => setRole(role.id, event.target.value)}
                  className="uml-num h-10 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 text-sm text-[var(--uml-ink)]"
                />
              </label>
            );
          })}
        </div>
      </fieldset>

      <p className="mt-4 text-sm text-[var(--uml-ink)]" data-bot="wedding-fit">
        <span className="uml-num">
          {plan.assignedGuests} of {plan.guests}
        </span>{' '}
        guests assigned · <span className="uml-num">{plan.capacity}</span> published beds. {plan.overflowNote}
      </p>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2" data-bot="wedding-assignments">
        {plan.assignments.map((row) => (
          <li
            key={`${row.role}-${row.slotId}`}
            className="rounded-2xl border border-[var(--uml-line)] px-3 py-2 text-xs leading-relaxed"
          >
            <span className="font-semibold text-[var(--uml-ink)]">{plan.roles.find((item) => item.role === row.role)?.label}</span>
            <span className="mt-0.5 block text-[var(--uml-muted)]">
              {row.houseName} · {row.place} · <span className="uml-num">{row.guests}</span> guests
              {row.shared ? ' · shared' : ''}
              {row.heldBeds > 0 ? ` · ${row.heldBeds} beds held with them` : ''}
            </span>
          </li>
        ))}
      </ul>

      <ol className="mt-5 space-y-3" data-bot="wedding-schedule">
        {plan.schedule.map((block) => (
          <li
            key={block.id}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/45 p-4"
            data-bot={block.id === 'house-rules' ? 'wedding-honesty' : `wedding-day-${block.id}`}
          >
            <p className="uml-kicker text-[var(--uml-gold)]">
              {block.day} · {block.time}
            </p>
            <h3 className="font-display mt-1 text-2xl">{block.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{block.detail}</p>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--uml-line)] pt-4">
        <p className="max-w-xl text-[11px] leading-relaxed text-[var(--uml-muted)]">
          Copy the lodging brief for the wedding party. It names published beds and the house rules. It does not hold a date or send a request.
        </p>
        <button
          type="button"
          data-bot="wedding-copy-brief"
          onClick={copyBrief}
          className="uml-gold-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs uppercase tracking-[0.12em]"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {copied ? 'Copied' : 'Copy wedding lodging brief'}
        </button>
      </div>
    </section>
  );
}
