import { useEffect, useState, type FormEvent } from 'react';
import { BrandMark } from './BrandMark';
import { TripMatchmaker } from './TripMatchmaker';
import { loadQuoteCalendar } from '../lib/booked-nights';
import { hostDeskHref } from '../lib/elite-front';
import { occasionHref, OCCASIONS } from '../lib/elite-occasions';
import { housePageHref } from '../lib/house-page';
import { houseProfile } from '../lib/house-catalog';
import { searchHouses } from '../lib/house-search';
import { SLEEPS } from '../lib/house-stay';
import { denverToday } from '../lib/market/dates';
import type { HouseId } from '../lib/market/types';

const NAMES: Record<HouseId, string> = { river: 'The River House', ranch: 'The Ranch House', lindon: 'The Lindon House' };
const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

/** The public homepage. The host desk is one link away, at /#/overview. */
export function FrontDoor() {
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState('8');
  const [calendar, setCalendar] = useState<'loading' | 'ready' | 'unread'>('loading');
  const [taken, setTaken] = useState<Partial<Record<HouseId, string[]>>>({});
  const [closed, setClosed] = useState<Partial<Record<HouseId, string[]>>>({});
  const [lines, setLines] = useState<{ house: HouseId; line: string; href: string }[] | null>(null);

  useEffect(() => {
    loadQuoteCalendar().then((live) => {
      if (!live) {
        setCalendar('unread');
        return;
      }
      setTaken(live.nights);
      setClosed(live.closed);
      setCalendar('ready');
    });
  }, []);

  function search(event: FormEvent) {
    event.preventDefault();
    const count = Number(guests);
    if (calendar !== 'ready' || !checkIn || !checkOut || !Number.isInteger(count)) {
      setLines(null);
      return;
    }
    const found = searchHouses(checkIn, checkOut, count, undefined, taken, denverToday(), () => 'unknown', closed);
    setLines(found.rows.map((row) => ({ house: row.house, line: row.line, href: row.href })));
  }

  return (
    <div className="min-h-screen bg-[var(--uml-bg)] text-[var(--uml-ink)]" data-bot="front-door">
      <header className="flex items-center justify-between px-5 py-4">
        <BrandMark />
        <a href={hostDeskHref()} className="text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]" data-bot="front-host">
          Host desk
        </a>
      </header>
      <section className="px-5 pb-10 pt-8 sm:px-10">
        <p className="uml-kicker">Utah Mountain Luxury</p>
        <h1 className="mt-3 max-w-3xl font-display text-5xl leading-tight sm:text-6xl">Three houses for the people you travel with.</h1>
        <p className="mt-4 max-w-xl text-[var(--uml-muted)]">Book direct in Provo Canyon and Utah Valley. No platform fee.</p>
        <form onSubmit={search} className="mt-8 flex flex-wrap items-end gap-3" data-bot="front-search">
          <label className="text-xs uppercase tracking-[0.14em]">
            Arrive
            <input type="date" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} className="mt-1 block rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
          </label>
          <label className="text-xs uppercase tracking-[0.14em]">
            Leave
            <input type="date" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} className="mt-1 block rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
          </label>
          <label className="text-xs uppercase tracking-[0.14em]">
            Guests
            <input value={guests} onChange={(event) => setGuests(event.target.value.replace(/[^\d]/g, '').slice(0, 2))} className="mt-1 block w-20 rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
          </label>
          <button type="submit" className="uml-gold-btn rounded-full px-5 py-3 text-xs uppercase tracking-[0.16em]" data-bot="front-search-go">
            See the houses
          </button>
        </form>
        {calendar === 'unread' && (
          <p className="mt-4 text-sm" data-bot="front-calendar-unread">
            The calendar could not be read, so this page does not say a house can be quoted.
          </p>
        )}
        {lines && (
          <ul className="mt-4 space-y-2 text-sm" data-bot="front-results">
            {lines.map((row) => (
              <li key={row.house}>
                <a href={row.href} className="underline">{row.line}</a>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-4 px-5 pb-12 sm:grid-cols-3 sm:px-10">
        {HOUSES.map((id) => (
          <a key={id} href={housePageHref(id)} className="uml-panel rounded-3xl p-5" data-bot={`front-house-${id}`}>
            <p className="uml-kicker">{NAMES[id]}</p>
            <p className="mt-2 font-display text-3xl">Sleeps {SLEEPS[id]}</p>
            <p className="mt-2 text-sm text-[var(--uml-muted)]">{houseProfile(id).tagline}</p>
          </a>
        ))}
      </section>
      <section className="px-5 pb-12 sm:px-10" data-bot="front-occasions">
        <h2 className="font-display text-3xl">What people come for</h2>
        <ul className="mt-4 flex flex-wrap gap-3">
          {OCCASIONS.map((page) => (
            <li key={page.slug}>
              <a href={occasionHref(page.slug)} className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm">{page.title}</a>
            </li>
          ))}
        </ul>
      </section>
      <TripMatchmaker />
    </div>
  );
}
