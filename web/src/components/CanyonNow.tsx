import { useEffect, useState } from 'react';
import { canyonNow } from '../lib/elite-hero';
import { denverToday } from '../lib/market/dates';
import type { HouseId } from '../lib/market/types';

/** The canyon as of this page load. A failed read is not rewritten as a clear day. */
export function CanyonNow({ house }: { house: HouseId }) {
  const [line, setLine] = useState('Reading the canyon…');
  const [motion, setMotion] = useState<'still' | 'drift'>('still');

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    fetch('/api/public/conditions')
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { sundance?: { snow48?: number | null }; river?: { ok?: boolean; cfs?: number }; alerts?: { event?: string }[] } | null) => {
        const next = canyonNow({
          house,
          date: denverToday(),
          snowInches: body?.sundance?.snow48 ?? null,
          riverCfs: body?.river?.ok ? body.river.cfs ?? null : null,
          alert: body?.alerts?.[0]?.event ?? null,
          reducedMotion: reduced,
        });
        setLine(next.line);
        setMotion(next.motion);
      })
      .catch(() => {
        const next = canyonNow({ house, date: denverToday(), snowInches: null, riverCfs: null, alert: null, reducedMotion: reduced });
        setLine(next.line);
        setMotion(next.motion);
      });
  }, [house]);

  return (
    <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="canyon-now" data-motion={motion}>
      {line}
    </p>
  );
}
