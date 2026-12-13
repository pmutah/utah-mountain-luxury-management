import { Download } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { buildLuxuryBrochurePdf, luxuryBrochureFilename } from '../lib/brochure-pdf';
import { CURATED_TRACKS, type ItineraryTrackId } from '../lib/itinerary-studio';
import type { HouseId } from '../lib/market/types';

const FIELD =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] outline-none placeholder:text-[var(--uml-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

function savePdf(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Guest card that builds a group lookbook in the browser and downloads it. */
export function LuxuryBrochureExport({ house }: { house: HouseId | 'all' }) {
  const titleId = useId();
  const dateId = useId();
  const trackId = useId();
  const [preparedFor, setPreparedFor] = useState('');
  const [tripStart, setTripStart] = useState('');
  const [track, setTrack] = useState<ItineraryTrackId>('reunion-celebration');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const filename = luxuryBrochureFilename(house);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const bytes = await buildLuxuryBrochurePdf({
        house,
        preparedFor: preparedFor.trim() || undefined,
        tripStart: tripStart || undefined,
        track,
      });
      savePdf(bytes, filename);
      setMessage('Lookbook downloaded. Nothing was charged and no dates were held.');
    } catch {
      setMessage('The lookbook could not be built. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="uml-panel rounded-2xl p-4" data-bot="luxury-brochure-export" data-house={house}>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">Lookbook</p>
          <h2 className="font-display text-2xl leading-tight text-[var(--uml-ink)]">Luxury PDF for the group</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">
            A dossier your family can forward. It is created on this device, does not hold dates, and nothing is charged.
          </p>
        </div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor={titleId}>
          Trip title
          <input
            id={titleId}
            data-bot="luxury-brochure-title"
            value={preparedFor}
            maxLength={140}
            autoComplete="off"
            placeholder="Johnson Family Reunion 2027"
            onChange={(event) => setPreparedFor(event.target.value)}
            className={FIELD}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor={dateId}>
            Arrival, optional
            <input
              id={dateId}
              data-bot="luxury-brochure-date"
              type="date"
              value={tripStart}
              onChange={(event) => setTripStart(event.target.value)}
              className={FIELD}
            />
          </label>
          <label className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor={trackId}>
            Itinerary theme
            <select
              id={trackId}
              data-bot="luxury-brochure-track"
              value={track}
              onChange={(event) => setTrack(event.target.value as ItineraryTrackId)}
              className={FIELD}
            >
              {CURATED_TRACKS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="submit"
          data-bot="luxury-brochure-download"
          disabled={busy}
          aria-busy={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--uml-gold)] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] transition-opacity disabled:cursor-wait disabled:opacity-60"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download Luxury PDF Lookbook
        </button>
        <p className="text-xs text-[var(--uml-muted)]" data-bot="luxury-brochure-status">
          {busy ? 'Preparing your lookbook...' : message || filename}
        </p>
      </form>
    </section>
  );
}
