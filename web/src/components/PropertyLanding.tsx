import { useEffect, useState, type FormEvent } from 'react';
import { loadQuoteCalendar } from '../lib/booked-nights';
import { denverToday } from '../lib/market/dates';
import { useTurnstile } from '../lib/platform/useTurnstile';
import type { YearPace } from '../lib/market/fill';
import type { QuotedSheetNight } from '../lib/market/rate-sheet';
import type { HouseId } from '../lib/market/types';
import {
  checkoutCrosses,
  monthDays,
  monthLabel,
  pickStay,
  shiftMonth,
} from '../lib/stay-calendar';
import {
  galleryFrames,
  propertyBySlug,
  propertyImageAttrs,
  propertyPagePath,
  propertyPages,
  type PropertyPage,
} from '../content/properties';
import { CopyPropertyButton } from './CopyPropertyLink';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const GUEST_EMAIL = 'utahmountainluxury@gmail.com';

const PAGE_STYLE = {
  background: '#07110f',
  color: '#f4f1ea',
  colorScheme: 'dark',
  ['--uml-bg' as string]: '#07110f',
  ['--uml-ink' as string]: '#f4f1ea',
  ['--uml-muted' as string]: '#c8c2b4',
  ['--uml-gold' as string]: '#d4b56a',
  ['--uml-gold-ink' as string]: '#1a1408',
  ['--uml-line' as string]: 'rgba(212, 181, 106, 0.28)',
  ['--uml-card' as string]: 'rgba(16, 36, 33, 0.92)',
} as const;

/**
 * The share page for one property.
 *
 * A header, a photo gallery, one short description, and Book Now.
 * Book Now opens the calendar and the request form on this same page.
 */
export function PropertyLanding({ slug }: { slug: string | null }) {
  if (!slug) return <PropertyIndex />;
  const page = propertyBySlug(slug);
  if (!page) return <PropertyMissing />;
  return <PropertyView page={page} slug={slug} />;
}

function PropertyLinks() {
  return (
    <ul className="mt-8 max-w-xl space-y-6">
      {propertyPages().map((page) => (
        <li key={page.slug}>
          <a href={propertyPagePath(page.slug)} className="font-display text-3xl text-[var(--uml-ink)]">
            {page.name}
          </a>
          <CopyPropertyButton
            slug={page.slug}
            label="Copy link"
            bot={`property-copy-${page.slug}`}
            className="mt-3 inline-flex h-11 items-center rounded-full border border-[var(--uml-line)] px-4 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--uml-gold)]"
          />
        </li>
      ))}
    </ul>
  );
}

function PropertyIndex() {
  return (
    <main className="min-h-screen px-5 py-16" style={PAGE_STYLE} data-bot="property-index">
      <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[var(--uml-gold)]">Utah Mountain Luxury</p>
      <h1 className="mt-4 font-display text-5xl">Properties</h1>
      <PropertyLinks />
    </main>
  );
}

function PropertyMissing() {
  return (
    <main className="min-h-screen px-5 py-16" style={PAGE_STYLE} data-bot="property-missing">
      <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[var(--uml-gold)]">Utah Mountain Luxury</p>
      <h1 className="mt-4 font-display text-4xl">That property is not listed.</h1>
      <PropertyLinks />
    </main>
  );
}

function PropertyView({ page, slug }: { page: PropertyPage; slug: string }) {
  const frames = galleryFrames(page.photos);
  const hero = frames.find((frame) => frame.kind === 'photo');
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    document.title = `${page.name} · Utah Mountain Luxury`;
    if (slug === page.slug) return;
    window.history.replaceState(null, '', `${propertyPagePath(page.slug)}${window.location.search}${window.location.hash}`);
  }, [page.name, page.slug, slug]);

  useEffect(() => {
    if (open == null) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(null);
      if (event.key === 'ArrowRight') setOpen((index) => (index == null ? index : (index + 1) % frames.length));
      if (event.key === 'ArrowLeft') {
        setOpen((index) => (index == null ? index : (index - 1 + frames.length) % frames.length));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, frames.length]);

  function openBooking(event: { preventDefault: () => void }) {
    event.preventDefault();
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const shown = open == null ? null : frames[open];

  return (
    <main className="min-h-screen" style={PAGE_STYLE} data-bot="property-landing" data-property={page.slug}>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--uml-line)] bg-[#07110f]/90 px-4 py-3 backdrop-blur">
        <p className="min-w-0 flex-1 truncate font-display text-2xl sm:text-3xl">{page.name}</p>
        <CopyPropertyButton
          slug={page.slug}
          label="Copy link"
          bot="property-copy-link"
          className="inline-flex h-12 shrink-0 items-center rounded-full border border-[var(--uml-line)] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold)]"
        />
        <a
          href="#book"
          onClick={openBooking}
          className="inline-flex h-12 shrink-0 items-center rounded-full bg-[var(--uml-gold)] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] sm:px-5 sm:tracking-[0.16em]"
          data-bot="property-book-now"
        >
          Book Now
        </a>
      </header>

      <section className="relative min-h-[72vh]">
        {hero ? (
          <img
            src={hero.src}
            alt={hero.alt}
            {...propertyImageAttrs(hero.src)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-[#102421]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#07110f] via-[#07110f]/45 to-[#07110f]/15" />
        <div className="relative flex min-h-[72vh] flex-col justify-end px-5 pb-12 sm:px-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[var(--uml-gold)]">Utah Mountain Luxury</p>
          <h1 className="mt-3 max-w-4xl font-display text-5xl leading-[0.95] sm:text-7xl" data-bot="property-name">
            {page.name}
          </h1>
          <a
            href="#book"
            onClick={openBooking}
            className="mt-8 inline-flex h-14 w-full max-w-xs items-center justify-center rounded-full bg-[var(--uml-gold)] text-sm font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold-ink)] sm:w-auto sm:px-10"
          >
            Book Now
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-3 py-3 sm:px-6" aria-label="Photos" data-bot="property-gallery">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          {frames.map((frame, index) =>
            frame.kind === 'slot' ? (
              <div
                key={frame.key}
                className="flex aspect-[4/3] items-end bg-[linear-gradient(160deg,#1a3330,#07110f)] p-3"
                data-bot="property-photo-slot"
              >
                <span className="text-[10px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Photo</span>
              </div>
            ) : (
              <button
                key={frame.src}
                type="button"
                className="block aspect-[4/3] overflow-hidden text-left"
                onClick={() => setOpen(index)}
                data-bot="property-photo"
              >
                <img
                  src={frame.src}
                  alt={frame.alt}
                  {...propertyImageAttrs(frame.src)}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  className="h-full w-full object-cover"
                />
              </button>
            ),
          )}
        </div>
      </section>

      {shown && shown.kind === 'photo' ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-black/92 p-4" role="dialog" aria-modal="true" aria-label={shown.alt}>
          <div className="flex justify-end">
            <button type="button" className="h-12 px-4 text-sm uppercase tracking-[0.16em] text-white" onClick={() => setOpen(null)}>
              Close
            </button>
          </div>
          <figure className="flex min-h-0 flex-1 flex-col items-center justify-center">
            <img src={shown.src} alt={shown.alt} className="max-h-[70vh] w-full object-contain" />
            <figcaption className="mt-3 text-center text-sm text-white">{shown.alt}</figcaption>
          </figure>
          <div className="flex justify-between">
            <button
              type="button"
              className="h-12 px-4 text-sm uppercase tracking-[0.16em] text-white"
              onClick={() => setOpen((index) => (index == null ? index : (index - 1 + frames.length) % frames.length))}
            >
              Previous
            </button>
            <button
              type="button"
              className="h-12 px-4 text-sm uppercase tracking-[0.16em] text-white"
              onClick={() => setOpen((index) => (index == null ? index : (index + 1) % frames.length))}
            >
              Next
            </button>
          </div>
        </div>
      ) : null}

      <section className="mx-auto max-w-2xl px-5 py-14 text-center" data-bot="property-description">
        <p className="font-display text-2xl leading-snug sm:text-3xl">{page.description}</p>
      </section>

      <PropertyBook page={page} />
    </main>
  );
}

function PropertyBook({ page }: { page: PropertyPage }) {
  const house = page.booking.house;
  const today = denverToday();
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [guests, setGuests] = useState('');
  const [note, setNote] = useState('');
  const [line, setLine] = useState('');
  const [statusPath, setStatusPath] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const bot = useTurnstile('book_request');
  const [calendar, setCalendar] = useState<'loading' | 'live' | 'off'>(house ? 'loading' : 'off');
  const [taken, setTaken] = useState<string[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [pace, setPace] = useState<YearPace>('unknown');
  const [sheet, setSheet] = useState<QuotedSheetNight[]>([]);
  const [hostBases, setHostBases] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!house) return;
    let cancel = false;
    loadQuoteCalendar()
      .then((result) => {
        if (cancel) return;
        if (!result) {
          setCalendar('off');
          return;
        }
        setTaken(result.nights[house] ?? []);
        setBlocked([...(result.closed[house] ?? []), ...(result.held[house] ?? [])]);
        setPace(result.pace[house] ?? 'unknown');
        setSheet(result.approved?.[house] ?? []);
        setHostBases(result.hostBases?.[house] ?? {});
        setCalendar('live');
      })
      .catch(() => {
        if (!cancel) setCalendar('off');
      });
    return () => {
      cancel = true;
    };
  }, [house]);

  function pick(next: { checkIn: string; checkOut: string }) {
    setCheckIn(next.checkIn);
    setCheckOut(next.checkOut);
    setLine('');
    setStatusPath(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLine('');
    setStatusPath(null);
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setLine('Choose a check-in and a later check-out.');
      return;
    }
    if (!house) {
      if (!page.booking.href) {
        setLine(`Send these dates to ${GUEST_EMAIL}.`);
        return;
      }
      openOffDesk(page, { checkIn, checkOut, guests, note });
      return;
    }
    const party = /^\d+$/.test(guests) ? Number(guests) : undefined;
    setSending(true);
    const response = await fetch('/api/book', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        propertyId: house,
        checkIn,
        checkOut,
        note: note.trim(),
        ...(party ? { guests: party } : {}),
        ...(bot.enforced && bot.token ? { turnstileToken: bot.token } : {}),
      }),
    }).catch(() => null);
    setSending(false);
    const body = (await response?.json().catch(() => null)) as { error?: string; notice?: string; statusPath?: string } | null;
    if (!response || !body) {
      setLine('That request was not saved. Nothing was charged.');
      return;
    }
    if (!response.ok) {
      if (bot.enforced) bot.reset();
      setLine(body.error ?? 'That request was not saved. Nothing was charged.');
      return;
    }
    setLine(body.notice ?? 'Your request is saved. A person will confirm these dates. Nothing was charged.');
    setStatusPath(typeof body.statusPath === 'string' && body.statusPath.startsWith('/request/') ? body.statusPath : null);
  }

  return (
    <section id="book" className="scroll-mt-20 px-4 pb-20 sm:px-8" data-bot="property-book">
      <div className="mx-auto max-w-xl rounded-[28px] border border-[var(--uml-line)] bg-[var(--uml-card)] p-5 sm:p-8">
        <h2 className="font-display text-4xl">Book this stay</h2>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">
          Choose your dates, then send a request. Nothing is charged, and the stay is not confirmed until we reply.
        </p>
        {house && calendar === 'live' ? (
          <StayPicker
            house={house}
            taken={taken}
            blocked={blocked}
            pace={pace}
            sheet={sheet}
            hostBases={hostBases}
            checkIn={checkIn}
            checkOut={checkOut}
            onPick={pick}
          />
        ) : (
          <div className="mt-6">
            <p className="text-sm text-[var(--uml-muted)]" data-bot="property-calendar-note">
              {house && calendar === 'loading'
                ? 'Reading the calendar.'
                : 'Choose your dates. A person will confirm them. This calendar is not marking nights open or booked.'}
            </p>
            {!(house && calendar === 'loading') ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                  Check-in
                  <input
                    type="date"
                    required
                    value={checkIn}
                    min={today}
                    onChange={(event) => pick({ checkIn: event.target.value, checkOut })}
                    className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-transparent px-3 py-3 text-base text-[var(--uml-ink)]"
                    data-bot="property-check-in"
                  />
                </label>
                <label className="text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                  Check-out
                  <input
                    type="date"
                    required
                    value={checkOut}
                    min={checkIn || today}
                    onChange={(event) => pick({ checkIn, checkOut: event.target.value })}
                    className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-transparent px-3 py-3 text-base text-[var(--uml-ink)]"
                    data-bot="property-check-out"
                  />
                </label>
              </div>
            ) : null}
          </div>
        )}
        {checkIn && checkOut ? (
          <p className="mt-4 text-sm" data-bot="property-dates">
            Arrive {checkIn}. Leave {checkOut}.
          </p>
        ) : null}
        <form className="mt-6 space-y-3" onSubmit={submit}>
          <Field label="Name" value={name} onChange={setName} autoComplete="name" required dataBot="property-guest-name" />
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required dataBot="property-guest-email" />
          <Field label="Phone" type="tel" value={phone} onChange={setPhone} autoComplete="tel" dataBot="property-guest-phone" />
          <Field label="Guests" type="number" value={guests} onChange={setGuests} dataBot="property-guests" />
          <label className="block text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Note
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-transparent px-3 py-3 text-base text-[var(--uml-ink)]"
              data-bot="property-note"
            />
          </label>
          {bot.enforced && (
            <div data-bot="property-bot-check">
              <div ref={bot.host} data-bot="property-bot-widget" />
              {bot.failed && (
                <p className="text-sm text-red-300" data-bot="property-bot-failed">
                  The bot check could not load. Reload the page to try again.
                </p>
              )}
            </div>
          )}
          <button
            type="submit"
            disabled={sending || (bot.enforced && !bot.token)}
            className="inline-flex h-14 w-full items-center justify-center rounded-full bg-[var(--uml-gold)] text-sm font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold-ink)] disabled:opacity-60"
            data-bot="property-request"
          >
            {sending ? 'Sending' : 'Send request'}
          </button>
        </form>
        {line ? (
          <p className="mt-4 text-sm" data-bot="property-request-line" role="status">
            {line}
          </p>
        ) : null}
        {statusPath ? (
          <p className="mt-2 text-sm">
            <a href={statusPath} className="underline">
              See this request
            </a>
          </p>
        ) : null}
      </div>
    </section>
  );
}

function openOffDesk(
  page: PropertyPage,
  stay: { checkIn: string; checkOut: string; guests: string; note: string },
) {
  const href = page.booking.href?.trim() ?? '';
  if (!href) return;
  if (href.toLowerCase().startsWith('mailto:')) {
    const url = new URL(href);
    if (!url.searchParams.get('subject')) url.searchParams.set('subject', page.name);
    url.searchParams.set(
      'body',
      [`Property: ${page.name}`, `Arrive: ${stay.checkIn}`, `Leave: ${stay.checkOut}`, stay.guests ? `Guests: ${stay.guests}` : '', stay.note]
        .filter(Boolean)
        .join('\n'),
    );
    window.location.href = url.toString();
    return;
  }
  const url = new URL(href, window.location.origin);
  url.searchParams.set('in', stay.checkIn);
  url.searchParams.set('out', stay.checkOut);
  window.location.assign(url.toString());
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  required = false,
  dataBot,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  dataBot: string;
}) {
  return (
    <label className="block text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
      {label}
      <input
        type={type}
        required={required}
        value={value}
        min={type === 'number' ? 1 : undefined}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-transparent px-3 py-3 text-base normal-case tracking-normal text-[var(--uml-ink)]"
        data-bot={dataBot}
      />
    </label>
  );
}

function StayPicker({
  house,
  taken,
  blocked,
  pace,
  sheet,
  hostBases,
  checkIn,
  checkOut,
  onPick,
}: {
  house: HouseId;
  taken: readonly string[];
  blocked: readonly string[];
  pace: YearPace;
  sheet: readonly QuotedSheetNight[];
  hostBases: Readonly<Record<string, number>>;
  checkIn: string;
  checkOut: string;
  onPick: (stay: { checkIn: string; checkOut: string }) => void;
}) {
  const today = denverToday();
  const [month, setMonth] = useState(checkIn.slice(0, 7) || today.slice(0, 7));
  const days = monthDays(month, house, taken, { checkIn, checkOut }, today, pace, blocked, sheet, hostBases);
  const choosingCheckout = Boolean(checkIn) && !checkOut;
  const earliest = today.slice(0, 7);
  const latest = shiftMonth(earliest, 17);

  return (
    <div className="mt-6" data-bot="property-calendar" data-month={month}>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          disabled={month <= earliest}
          onClick={() => setMonth(shiftMonth(month, -1))}
          className="h-11 rounded-full border border-[var(--uml-line)] px-4 text-xs disabled:opacity-30"
        >
          Prev
        </button>
        <p className="font-display text-2xl">{monthLabel(month)}</p>
        <button
          type="button"
          aria-label="Next month"
          disabled={month >= latest}
          onClick={() => setMonth(shiftMonth(month, 1))}
          className="h-11 rounded-full border border-[var(--uml-line)] px-4 text-xs disabled:opacity-30"
        >
          Next
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        {WEEKDAYS.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((day) => {
          const cannotStart = day.startNights == null && !day.booked && !day.held && !day.closed && !day.past;
          const crosses = choosingCheckout && checkoutCrosses(checkIn, day.iso, house, taken, blocked);
          const disabled =
            !day.inMonth || day.past || day.closed || ((day.booked || day.held) && !choosingCheckout) || (cannotStart && !choosingCheckout) || crosses;
          const selected = day.isCheckIn || day.isCheckOut || day.inStay;
          return (
            <button
              key={day.iso}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              aria-label={day.iso}
              data-bot="property-day"
              data-date={day.iso}
              onClick={() => onPick(pickStay({ checkIn, checkOut }, day.iso, taken, house, today, blocked))}
              className={`min-h-11 rounded-xl px-1 py-1 text-left text-sm ${day.inMonth ? '' : 'invisible'} ${
                selected ? 'bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border border-[var(--uml-line)]'
              } ${disabled && day.inMonth ? 'opacity-40' : ''}`}
            >
              <span className="block">{Number(day.iso.slice(8))}</span>
              {day.inMonth && day.booked ? <span className="block text-[9px] uppercase">Booked</span> : null}
              {day.inMonth && !day.booked && (day.held || day.closed) && !day.past ? (
                <span className="block text-[9px] uppercase">Closed</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-[var(--uml-muted)]">
        Tap a check-in night, then the morning you leave. Booked and closed nights stay unavailable.
      </p>
    </div>
  );
}
