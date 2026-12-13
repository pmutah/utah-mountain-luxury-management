/**
 * Owner Master Control — the Side 1 shell.
 *
 * Ten workspaces share one sidebar. The pulse strip is the live link between
 * the public site, this desk, and the guest app. Specialized desks plug in
 * through slots so this file never imports them.
 */

import { Suspense, useCallback, useEffect, useMemo, useState, type ComponentType, type CSSProperties } from 'react';
import {
  BOOKING_CHANNELS,
  CHANNEL_LABELS,
  GOVERNANCE_API_PATH,
  MARKETING_SKILLS,
  MASTER_WORKSPACES,
  PORTFOLIO,
  RIVER_WING_SCOPES,
  SYNERGY_API_PATH,
  WING_LABELS,
  buildBookingCascadePlan,
  isPortfolioProperty,
  isRiverWingScope,
  workspaceById,
  type BookingCascadePlan,
  type BookingChannel,
  type HouseSynergyPulse,
  type MasterWorkspaceId,
  type PortfolioPropertyId,
  type RiverWingScope,
  type SynergyTrigger,
  type ThreeSidedSynergyState,
} from '../lib/master-control';
import { applyTheme, readThemeChoice, resolveTheme } from '../lib/theme';
import { isFeatureLive, useSiteControl } from '../lib/site-control-client';

export type MasterCommandSlots = {
  SmartHomeDesk?: ComponentType;
  MarketingGeniusDesk?: ComponentType;
  MarketingSkillsConsole?: ComponentType;
  ConciergeBudgetDesk?: ComponentType;
  AgentMeshDesk?: ComponentType;
  IntegrationsHub?: ComponentType;
};

type ThemeName = 'noir' | 'snow';

type GovModule = {
  id: string;
  name: string;
  status: string;
  liveEnabled: boolean;
  wave: number;
};

type GovView = {
  version: number;
  summary: string;
  gateMode: string;
  loopStatus: string;
  intensity: string;
  heroHeadline: string;
  bannerText: string;
  bannerOn: boolean;
  modules: GovModule[];
};

const ALPINE: CSSProperties = {
  '--uml-bg': '#07110f',
  '--uml-card': 'rgba(16, 36, 33, 0.92)',
  '--uml-line': 'rgba(212, 181, 106, 0.28)',
  '--uml-ink': '#f4f1ea',
  '--uml-muted': '#8fa39c',
  '--uml-gold': '#d4b56a',
  '--uml-gold-ink': '#1a1408',
  '--uml-surface-2': 'rgba(26, 51, 48, 0.92)',
  '--uml-surface-input': '#102421',
  background:
    'radial-gradient(120% 80% at 100% -10%, rgba(212, 181, 106, 0.16), transparent 46%), radial-gradient(90% 70% at -10% 110%, rgba(61, 143, 138, 0.2), transparent 50%), #07110f',
  color: '#f4f1ea',
} as CSSProperties;

const SNOW: CSSProperties = {
  '--uml-bg': '#f6f3ec',
  '--uml-card': 'rgba(255, 253, 248, 0.94)',
  '--uml-line': 'rgba(28, 43, 39, 0.12)',
  '--uml-ink': '#1c2b27',
  '--uml-muted': '#5e6f6a',
  '--uml-gold': '#8c6b2f',
  '--uml-gold-ink': '#fffdf8',
  '--uml-surface-2': 'rgba(255, 253, 248, 0.98)',
  '--uml-surface-input': '#fffdf8',
  background:
    'radial-gradient(120% 80% at 100% -10%, rgba(46, 122, 118, 0.12), transparent 46%), #f6f3ec',
  color: '#1c2b27',
} as CSSProperties;

function money(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(cents / 100);
}

function isState(value: unknown): value is ThreeSidedSynergyState {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<ThreeSidedSynergyState>;
  return row.ok === true && Boolean(row.health && row.bookings && row.houses && row.storefront && row.marketing);
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function errorOf(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null;
  const error = (value as { error?: unknown }).error;
  return typeof error === 'string' && error.trim() ? error : null;
}

function readGovernance(value: unknown): GovView | null {
  if (!value || typeof value !== 'object') return null;
  const body = value as { state?: unknown; summary?: unknown };
  if (!body.state || typeof body.state !== 'object') return null;
  const state = body.state as Record<string, unknown>;
  const loop = state.loop && typeof state.loop === 'object' ? (state.loop as Record<string, unknown>) : {};
  const content = state.content && typeof state.content === 'object' ? (state.content as Record<string, unknown>) : {};
  const banner = content.announcementBanner && typeof content.announcementBanner === 'object'
    ? (content.announcementBanner as Record<string, unknown>)
    : {};
  const modules = Array.isArray(state.modules)
    ? state.modules.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const row = item as Record<string, unknown>;
        if (typeof row.id !== 'string' || typeof row.name !== 'string') return [];
        return [{
          id: row.id,
          name: row.name,
          status: typeof row.status === 'string' ? row.status : 'building',
          liveEnabled: row.liveEnabled === true,
          wave: typeof row.wave === 'number' ? row.wave : 0,
        }];
      })
    : [];
  return {
    version: typeof state.version === 'number' ? state.version : 0,
    summary: typeof body.summary === 'string' ? body.summary : '',
    gateMode: typeof state.gateMode === 'string' ? state.gateMode : '',
    loopStatus: typeof loop.status === 'string' ? loop.status : '',
    intensity: typeof loop.intensity === 'string' ? loop.intensity : 'standard',
    heroHeadline: typeof content.heroHeadline === 'string' ? content.heroHeadline : '',
    bannerText: typeof banner.text === 'string' ? banner.text : '',
    bannerOn: banner.enabled === true,
    modules,
  };
}

function Plug({
  component: Component,
  bot,
  title,
  detail,
}: {
  component?: ComponentType;
  bot: string;
  title: string;
  detail: string;
}) {
  if (!Component) {
    return (
      <div className="rounded-3xl border border-dashed border-[var(--uml-line)] p-5" data-bot={bot}>
        <p className="uml-kicker">{title}</p>
        <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{detail}</p>
      </div>
    );
  }
  return (
    <div data-bot={bot}>
      <Suspense fallback={<p className="text-sm text-[var(--uml-muted)]" data-bot={`${bot}-loading`}>Opening the desk…</p>}>
        <Component />
      </Suspense>
    </div>
  );
}

function Metric({ bot, label, value, detail }: { bot: string; label: string; value: string; detail: string }) {
  return (
    <article className="uml-panel rounded-3xl p-4" data-bot={bot}>
      <p className="uml-kicker">{label}</p>
      <p className="uml-num mt-2 font-display text-4xl">{value}</p>
      <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{detail}</p>
    </article>
  );
}

export function MasterCommandCenter({
  slots,
  initialWorkspace = 'command',
}: {
  slots?: MasterCommandSlots;
  initialWorkspace?: MasterWorkspaceId;
}) {
  const [theme, setTheme] = useState<ThemeName>(() => resolveTheme(readThemeChoice()));
  const [workspaceId, setWorkspaceId] = useState<MasterWorkspaceId>(workspaceById(initialWorkspace)?.id ?? 'command');
  const [pulse, setPulse] = useState<ThreeSidedSynergyState | null>(null);
  const [pulseNote, setPulseNote] = useState('Reading the three sides…');
  const [gov, setGov] = useState<GovView | null>(null);
  const [govNote, setGovNote] = useState('');
  const [hero, setHero] = useState('');
  const [banner, setBanner] = useState('');
  const [bannerOn, setBannerOn] = useState(false);
  const [busyGov, setBusyGov] = useState('');
  const [propertyId, setPropertyId] = useState<PortfolioPropertyId>('river');
  const [unitScope, setUnitScope] = useState<RiverWingScope>('main');
  const [channel, setChannel] = useState<BookingChannel>('direct');
  const [trigger, setTrigger] = useState<SynergyTrigger>('direct_booking');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guestLabel, setGuestLabel] = useState('');
  const [offerSlug, setOfferSlug] = useState('');
  const [cascadeNote, setCascadeNote] = useState('');
  const [savingCascade, setSavingCascade] = useState(false);

  const controls = useSiteControl();
  const marketing = isFeatureLive(controls, 'autonomous-marketing-engine');
  const skills = isFeatureLive(controls, 'marketing-genius-9-skills');
  const enabledWorkspace = (id: MasterWorkspaceId) => {
    switch (id) {
      case 'marketing': return marketing || skills;
      case 'smarthome': return isFeatureLive(controls, 'unified-smart-home');
      case 'concierge': return isFeatureLive(controls, 'nora-butler-purchasing');
      case 'connectors': return isFeatureLive(controls, 'universal-connector-hub');
      default: return true;
    }
  };
  const workspace = (enabledWorkspace(workspaceId) && workspaceById(workspaceId)) || MASTER_WORKSPACES[0]!;

  const loadPulse = useCallback(async () => {
    try {
      const res = await fetch(SYNERGY_API_PATH, { credentials: 'include' });
      const body = await readJson(res);
      if (!res.ok || !isState(body)) {
        setPulse(null);
        setPulseNote(errorOf(body) ?? 'Sign in to see the live sync.');
        return;
      }
      setPulse(body);
      setPulseNote(body.health.headline);
    } catch {
      setPulse(null);
      setPulseNote('The synergy bus did not answer.');
    }
  }, []);

  const loadGovernance = useCallback(async () => {
    try {
      const res = await fetch(GOVERNANCE_API_PATH, { credentials: 'include' });
      const body = await readJson(res);
      const view = readGovernance(body);
      if (!res.ok || !view) {
        setGov(null);
        setGovNote(errorOf(body) ?? 'Muse or Amanda authorization loads the review gate.');
        return;
      }
      setGov(view);
      setHero(view.heroHeadline);
      setBanner(view.bannerText);
      setBannerOn(view.bannerOn);
      setGovNote(view.summary || `Governance rev ${view.version}.`);
    } catch {
      setGov(null);
      setGovNote('The governance gate did not answer.');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPulse();
    }, 0);
    const poll = window.setInterval(() => {
      void loadPulse();
    }, 20_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(poll);
    };
  }, [loadPulse]);

  useEffect(() => {
    if (workspaceId !== 'governance') return;
    const timer = window.setTimeout(() => {
      void loadGovernance();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [workspaceId, loadGovernance]);

  function chooseTheme(next: ThemeName) {
    setTheme(next);
    applyTheme(next);
  }

  const preview = useMemo(() => {
    if (!checkIn || !checkOut) return null;
    return buildBookingCascadePlan({
      bookingId: 'preview',
      propertyId,
      unitScope: propertyId === 'river' ? unitScope : 'whole',
      channel,
      checkIn,
      checkOut,
      guestLabel,
      offerSlug,
      trigger: trigger === 'replay' || trigger === 'stay_lifecycle' ? 'direct_booking' : trigger,
    });
  }, [channel, checkIn, checkOut, guestLabel, offerSlug, propertyId, trigger, unitScope]);

  async function dispatchCascade() {
    const built = preview ?? buildBookingCascadePlan({
      bookingId: 'preview',
      propertyId,
      unitScope,
      channel,
      checkIn,
      checkOut,
      guestLabel,
      offerSlug,
      trigger,
    });
    if (!built.ok) {
      setCascadeNote(built.error);
      return;
    }
    setSavingCascade(true);
    setCascadeNote('Recording the cascade…');
    try {
      const res = await fetch(SYNERGY_API_PATH, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'dispatch',
          trigger,
          bookingId: `direct-${Date.now()}`,
          propertyId,
          unitScope: propertyId === 'river' ? unitScope : 'whole',
          channel,
          checkIn,
          checkOut,
          guestLabel,
          offerSlug,
        }),
      });
      const body = await readJson(res);
      if (!res.ok) {
        setCascadeNote(errorOf(body) ?? 'The cascade was not saved.');
        return;
      }
      const plan = body && typeof body === 'object' ? (body as { plan?: BookingCascadePlan }).plan : undefined;
      const titles = plan?.steps?.map((step) => step.title).join(' · ');
      setCascadeNote(titles || 'Cascade recorded across all five steps.');
      await loadPulse();
    } catch {
      setCascadeNote('The synergy bus did not answer.');
    } finally {
      setSavingCascade(false);
    }
  }

  async function govern(actionBody: Record<string, unknown>, busy: string) {
    setBusyGov(busy);
    try {
      const res = await fetch(GOVERNANCE_API_PATH, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(actionBody),
      });
      const responseBody = await readJson(res);
      if (!res.ok) {
        setGovNote(errorOf(responseBody) ?? 'The governance gate refused that change.');
        return;
      }
      const summary = responseBody && typeof responseBody === 'object' ? (responseBody as { summary?: unknown }).summary : '';
      setGovNote(typeof summary === 'string' && summary ? summary : 'Governance updated.');
      await loadGovernance();
      await loadPulse();
    } catch {
      setGovNote('The governance gate did not answer.');
    } finally {
      setBusyGov('');
    }
  }

  const housePulse = (id: PortfolioPropertyId): HouseSynergyPulse | null => pulse?.houses[id] ?? null;

  return (
    <section
      className="min-h-screen px-4 py-6 sm:px-6 lg:px-8"
      style={theme === 'snow' ? SNOW : ALPINE}
      data-bot="master-command-center"
      data-theme={theme === 'snow' ? 'snow' : 'alpine'}
      data-uml-master={workspace.id}
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="uml-kicker">Utah Mountain Luxury</p>
          <h1 className="font-display text-5xl leading-none">Master Control</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--uml-muted)]">
            Side 1 keeps the public site, the guest app, and the houses on one book.
          </p>
        </div>
        <div className="flex gap-2" data-bot="master-theme">
          <button type="button" className="uml-nav" data-bot="master-theme-alpine" aria-pressed={theme === 'noir'} onClick={() => chooseTheme('noir')}>
            Alpine Pine
          </button>
          <button type="button" className="uml-nav" data-bot="master-theme-snow" aria-pressed={theme === 'snow'} onClick={() => chooseTheme('snow')}>
            Fresh Snow
          </button>
        </div>
      </header>

      <div className="mt-6 grid gap-3 lg:grid-cols-3" data-bot="master-synergy-pulse">
        <PulseCard bot="master-side-public" eyebrow="Side 3" side={pulse?.health.sides.publicSite} fallback="Public website" />
        <PulseCard bot="master-side-control" eyebrow="Side 1" side={pulse?.health.sides.masterControl} fallback="Master control" />
        <PulseCard bot="master-side-guest" eyebrow="Side 2" side={pulse?.health.sides.guestPwa} fallback="Guest stay app" />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--uml-muted)]" data-bot="master-synergy-headline">{pulseNote}</p>
        <button type="button" className="uml-nav" data-bot="master-synergy-refresh" onClick={() => void loadPulse()}>
          Refresh pulse
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav className="uml-sidebar flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible" data-bot="master-nav" aria-label="Master control">
          {MASTER_WORKSPACES.map((item) => enabledWorkspace(item.id) && (
            <button
              key={item.id}
              type="button"
              className="uml-side shrink-0"
              data-bot={item.bot}
              aria-current={item.id === workspace.id ? 'page' : undefined}
              onClick={() => setWorkspaceId(item.id)}
            >
              <span className="uml-num w-6 text-[10px] tracking-widest text-[var(--uml-gold)]">{String(item.order).padStart(2, '0')}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="min-w-0 space-y-4" data-bot={`master-workspace-${workspace.id}`}>
          <div>
            <p className="uml-kicker">{workspace.kicker}</p>
            <h2 className="font-display text-4xl">{workspace.label}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{workspace.summary}</p>
          </div>

          {workspace.id === 'command' ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Metric
                bot="master-metric-revenue"
                label="Booked ahead"
                value={pulse?.sources.bookings ? money(pulse.bookings.bookedAheadCents) : '—'}
                detail={pulse?.sources.bookings ? 'Confirmed stays still on the book.' : 'Waiting on the book.'}
              />
              <Metric
                bot="master-metric-occupancy"
                label="Occupancy"
                value={pulse ? `${pulse.bookings.occupancyPct}%` : '—'}
                detail={pulse ? `${pulse.bookings.activeStays} active stay${pulse.bookings.activeStays === 1 ? '' : 's'} today.` : 'Waiting on the book.'}
              />
              <Metric
                bot="master-metric-escalations"
                label="Nora escalations"
                value={pulse ? String(pulse.nora.escalations) : '—'}
                detail="Urgent threads waiting on a host."
              />
              <Metric
                bot="master-metric-stays"
                label="Active stays"
                value={pulse ? String(pulse.bookings.activeStays) : '—'}
                detail={`${pulse?.bookings.liveBookings ?? '—'} live bookings on the calendar.`}
              />
              <Metric
                bot="master-metric-marketing"
                label="Marketing wins"
                value={pulse ? String(pulse.marketing.attributedBookings) : '—'}
                detail={`Autonomy is ${pulse?.marketing.autonomy ?? 'idle'}.`}
              />
              <Metric
                bot="master-metric-flags"
                label="Live flags"
                value={pulse ? String(pulse.storefront.activeFeatureFlags.length) : '—'}
                detail={pulse?.storefront.readable ? `Storefront rev ${pulse.storefront.governanceVersion}.` : 'Waiting on governance.'}
              />
            </div>
          ) : null}

          {workspace.id === 'properties' ? (
            <div className="grid gap-3 lg:grid-cols-3">
              {PORTFOLIO.map((house) => {
                const live = housePulse(house.id);
                return (
                  <article key={house.id} className="uml-panel rounded-3xl p-5" data-bot={`master-house-${house.id}`}>
                    <p className="uml-kicker">{house.place}</p>
                    <h3 className="mt-1 font-display text-3xl">{house.name}</h3>
                    <p className="mt-3 text-sm leading-6">{house.split}</p>
                    <p className="mt-4 uml-num text-2xl" data-bot={`master-house-revenue-${house.id}`}>
                      {live ? money(live.bookedAheadCents) : 'Not on this login'}
                    </p>
                    <p className="mt-1 text-sm text-[var(--uml-muted)]">
                      {live ? `${live.activeStays} in house · ${live.liveBookings} booked ahead` : 'Live figures stay with the houses on this login.'}
                    </p>
                  </article>
                );
              })}
              <p className="text-sm text-[var(--uml-muted)] lg:col-span-3" data-bot="master-construction-note">
                Construction partner spend stays on the construction project.
              </p>
            </div>
          ) : null}

          {workspace.id === 'bookings' ? (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2" data-bot="master-channels">
                  {BOOKING_CHANNELS.map((id) => (
                    <span key={id} className="uml-nav" data-bot={`master-channel-${id}`}>{CHANNEL_LABELS[id]}</span>
                  ))}
                </div>
                <p className="text-sm text-[var(--uml-muted)]" data-bot="master-hold-queue">
                  Direct hold queue: {pulse ? pulse.bookings.holdQueue : '—'}.
                </p>
                <ul className="space-y-2" data-bot="master-recent-bookings">
                  {(pulse?.recentEvents ?? []).map((event) => (
                    <li key={event.id} className="uml-panel rounded-2xl px-4 py-3 text-sm">
                      {event.guestLabel} · {event.propertyId} · {WING_LABELS[event.unitScope]} · {CHANNEL_LABELS[event.channel]} · {event.checkIn} to {event.checkOut}
                    </li>
                  ))}
                  {(pulse?.recentEvents.length ?? 0) === 0 ? <li className="text-sm text-[var(--uml-muted)]">The next direct booking will light up all five steps.</li> : null}
                </ul>
              </div>
              <form
                className="uml-panel space-y-3 rounded-3xl p-5"
                data-bot="master-cascade-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void dispatchCascade();
                }}
              >
                <p className="uml-kicker">Record a cascade</p>
                <label className="block text-sm">
                  House
                  <select className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-cascade-property" value={propertyId} onChange={(event) => {
                    const next = event.target.value;
                    if (isPortfolioProperty(next)) setPropertyId(next);
                  }}>
                    {PORTFOLIO.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}
                  </select>
                </label>
                {propertyId === 'river' ? (
                  <label className="block text-sm">
                    Wing
                    <select className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-cascade-wing" value={unitScope} onChange={(event) => {
                      const next = event.target.value;
                      if (isRiverWingScope(next)) setUnitScope(next);
                    }}>
                      {RIVER_WING_SCOPES.map((id) => <option key={id} value={id}>{WING_LABELS[id]}</option>)}
                    </select>
                  </label>
                ) : null}
                <label className="block text-sm">
                  Channel
                  <select className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-cascade-channel" value={channel} onChange={(event) => {
                    const next = event.target.value;
                    if (next === 'airbnb' || next === 'vrbo' || next === 'booking_com' || next === 'direct') setChannel(next);
                  }}>
                    {BOOKING_CHANNELS.map((id) => <option key={id} value={id}>{CHANNEL_LABELS[id]}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  Trigger
                  <select className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-cascade-trigger" value={trigger} onChange={(event) => {
                    const next = event.target.value;
                    if (next === 'direct_hold' || next === 'direct_booking' || next === 'host_accept') setTrigger(next);
                  }}>
                    <option value="direct_booking">Direct booking</option>
                    <option value="direct_hold">Direct hold</option>
                    <option value="host_accept">Host accept</option>
                  </select>
                </label>
                <label className="block text-sm">
                  Check-in
                  <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-cascade-check-in" type="date" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} required />
                </label>
                <label className="block text-sm">
                  Check-out
                  <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-cascade-check-out" type="date" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} required />
                </label>
                <label className="block text-sm">
                  Guest
                  <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-cascade-guest" value={guestLabel} onChange={(event) => setGuestLabel(event.target.value)} placeholder="First name" />
                </label>
                <label className="block text-sm">
                  Offer slug
                  <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-cascade-offer" value={offerSlug} onChange={(event) => setOfferSlug(event.target.value)} placeholder="canyon-week" />
                </label>
                {preview?.ok ? (
                  <ol className="space-y-1 text-sm leading-6" data-bot="master-cascade-preview">
                    {preview.plan.steps.map((step) => <li key={step.id}>{step.step}. {step.title}</li>)}
                  </ol>
                ) : preview ? <p className="text-sm text-[var(--uml-danger)]">{preview.error}</p> : null}
                <button type="submit" className="uml-gold-btn w-full rounded-full px-4 py-3 text-sm" data-bot="master-cascade-dispatch" disabled={savingCascade}>
                  {savingCascade ? 'Saving…' : 'Dispatch cascade'}
                </button>
                {cascadeNote ? <p className="text-sm leading-6" data-bot="master-cascade-status">{cascadeNote}</p> : null}
              </form>
            </div>
          ) : null}

          {workspace.id === 'pricing' ? (
            <div className="grid gap-3 lg:grid-cols-3" data-bot="master-pricing">
              <article className="uml-panel rounded-3xl p-5">
                <p className="uml-kicker">Dynamic pricing</p>
                <p className="mt-2 font-display text-3xl">{pulse?.storefront.pricingMode ?? 'approved-only'}</p>
                <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">Shadow, approved-only, or paused. The mode is the policy Muse and Amanda last saved.</p>
              </article>
              <article className="uml-panel rounded-3xl p-5">
                <p className="uml-kicker">Approved rates</p>
                <p className="mt-2 font-display text-3xl">{pulse?.storefront.directPromoPct ?? 20}%</p>
                <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">Direct promo on the published sheet. Rates themselves stay on the pricing desk.</p>
              </article>
              <article className="uml-panel rounded-3xl p-5" data-bot="master-river-wings">
                <p className="uml-kicker">River 3-wing split</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {RIVER_WING_SCOPES.map((id) => <li key={id} data-bot={`master-wing-${id}`}>{WING_LABELS[id]}</li>)}
                </ul>
                <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">A River stay names whole house, Main Lodge, Rec Wing, or Garage Suite before a rate or a scene can run.</p>
              </article>
            </div>
          ) : null}

          {workspace.id === 'marketing' ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric bot="master-roas" label="ROAS" value={pulse?.marketing.roas === null || pulse?.marketing.roas === undefined ? '—' : String(pulse.marketing.roas)} detail={`Spend cap ${pulse?.marketing.spendCapUsd ?? '—'} USD.`} />
                <Metric bot="master-autonomy" label="Autonomy" value={pulse?.marketing.autonomy ?? 'idle'} detail={`${pulse?.marketing.vacancyDatesHeld ?? 0} nights held out of vacancy ads.`} />
                <Metric bot="master-attributed" label="Attributed stays" value={pulse ? String(pulse.marketing.attributedBookings) : '—'} detail="Each booking counts once." />
              </div>
              {skills && <ol className="grid gap-3 md:grid-cols-3" data-bot="master-marketing-skills">
                {MARKETING_SKILLS.map((skill, index) => (
                  <li key={skill.id} className="uml-panel rounded-3xl p-4" data-bot={`master-skill-${skill.id}`}>
                    <p className="uml-kicker">Skill {index + 1}</p>
                    <p className="mt-2 font-medium">{skill.label}</p>
                    <p className="mt-1 text-sm leading-6 text-[var(--uml-muted)]">{skill.detail}</p>
                  </li>
                ))}
              </ol>}
              {marketing && <Plug component={slots?.MarketingGeniusDesk} bot="master-slot-marketing" title="Marketing Genius desk" detail="Campaigns and spend." />}
              {skills && <Plug component={slots?.MarketingSkillsConsole} bot="master-slot-skills" title="9-skill CMO console" detail="Marketing skill runner." />}
            </div>
          ) : null}

          {workspace.id === 'smarthome' ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric bot="master-home-readiness" label="Readiness" value={pulse?.smartHome.readiness ?? 'idle'} detail={`${pulse?.smartHome.unitsScheduled ?? 0} unit checklists scheduled.`} />
                <Metric bot="master-home-devices" label="Devices" value={pulse ? String(pulse.smartHome.deviceCount) : '—'} detail="Thermostats, locks, lights, spa, and scenes." />
                <Metric bot="master-home-wings" label="River wings" value="4" detail="Whole house, Main Lodge, Rec Wing, Garage Suite." />
              </div>
              <Plug component={slots?.SmartHomeDesk} bot="master-slot-smarthome" title="Smart home desk" detail="Plug SmartHomeDesk here. Commands stay scoped to the house and, at River, to one wing." />
            </div>
          ) : null}

          {workspace.id === 'concierge' ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Metric bot="master-nora-escalations" label="Escalation inbox" value={pulse ? String(pulse.nora.escalations) : '—'} detail="Threads Nora handed to a host." />
                <Metric bot="master-nora-orders" label="Order ledger" value={pulse ? String(pulse.nora.orders) : '—'} detail="Budget-managed orders across the open stays." />
              </div>
              <Plug component={slots?.ConciergeBudgetDesk} bot="master-slot-concierge" title="Concierge budget desk" detail="Plug ConciergeBudgetDesk here for stay caps and the order ledger." />
            </div>
          ) : null}

          {workspace.id === 'guests' ? (
            <div className="space-y-3" data-bot="master-guest-vault">
              <p className="text-sm leading-6 text-[var(--uml-muted)]">
                Memory keeps coffee, pillows, and the occasions they told Nora. Arrival details stay on the lock and in the guest app.
              </p>
              <ul className="space-y-2">
                {(pulse?.recentEvents ?? []).map((event) => (
                  <li key={event.id} className="uml-panel rounded-2xl px-4 py-3 text-sm" data-bot={`master-guest-${event.bookingId}`}>
                    {event.guestLabel} · {event.activePhase.replaceAll('_', ' ')} · {event.portalPath}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {workspace.id === 'connectors' ? (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3" data-bot="master-connector-modes">
                <article className="uml-panel rounded-3xl p-5" data-bot="master-connector-oauth"><p className="uml-kicker">OAuth</p><p className="mt-2 text-sm leading-6">Connected accounts report status here. Grants stay in the vault.</p></article>
                <article className="uml-panel rounded-3xl p-5" data-bot="master-connector-keys"><p className="uml-kicker">API keys</p><p className="mt-2 text-sm leading-6">Keys stay masked. The hub shows whether a provider is connected.</p></article>
                <article className="uml-panel rounded-3xl p-5" data-bot="master-connector-sandbox"><p className="uml-kicker">Sandbox</p><p className="mt-2 text-sm leading-6">Sandbox is the resting state until a provider is connected.</p></article>
              </div>
              <Plug component={slots?.IntegrationsHub} bot="master-slot-connectors" title="Integrations hub" detail="Plug IntegrationsHub here for webhooks and provider status." />
            </div>
          ) : null}

          {workspace.id === 'governance' ? (
            <div className="space-y-4" data-bot="master-governance-panel">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm leading-6 text-[var(--uml-muted)]" data-bot="master-gov-status">{govNote || 'Opening the Muse and Amanda gate…'}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="uml-nav" data-bot="master-gov-refresh" onClick={() => void loadGovernance()}>Refresh gate</button>
                  <button type="button" className="uml-nav" data-bot="master-gov-rollback-site" disabled={Boolean(busyGov)} onClick={() => void govern({ action: 'rollback', reason: 'Site rollback from Master Control.' }, 'rollback-site')}>Roll back site</button>
                  <button type="button" className="uml-gold-btn rounded-full px-4 py-2 text-sm" data-bot="master-gov-deploy" disabled={Boolean(busyGov)} onClick={() => void govern({ action: 'trigger_deploy', reason: 'Deploy ordered from Master Control.' }, 'deploy')}>Deploy</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2" data-bot="master-gov-intensity">
                {(['standard', 'high', 'xhigh'] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    className="uml-nav"
                    data-bot={`master-gov-intensity-${level}`}
                    aria-pressed={gov?.intensity === level}
                    disabled={Boolean(busyGov)}
                    onClick={() => void govern({ action: 'set_loop_control', intensity: level }, level)}
                  >
                    Loop {level}
                  </button>
                ))}
              </div>
              <form
                className="uml-panel grid gap-3 rounded-3xl p-5 md:grid-cols-2"
                data-bot="master-gov-content"
                onSubmit={(event) => {
                  event.preventDefault();
                  void govern({
                    action: 'update_content',
                    heroHeadline: hero,
                    announcementBanner: { enabled: bannerOn, text: banner, tone: 'gold' },
                  }, 'content');
                }}
              >
                <label className="block text-sm">
                  Hero
                  <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-gov-hero" value={hero} onChange={(event) => setHero(event.target.value)} />
                </label>
                <label className="block text-sm">
                  Banner
                  <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" data-bot="master-gov-banner" value={banner} onChange={(event) => setBanner(event.target.value)} />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" data-bot="master-gov-banner-enabled" checked={bannerOn} onChange={(event) => setBannerOn(event.target.checked)} />
                  Banner on the public site
                </label>
                <button type="submit" className="uml-gold-btn rounded-full px-4 py-3 text-sm" data-bot="master-gov-save-content" disabled={Boolean(busyGov) || !gov}>
                  Save hero and banner
                </button>
              </form>
              <p className="text-sm text-[var(--uml-muted)]" data-bot="master-gov-meta">
                {gov ? `${gov.modules.length} governed modules · gate ${gov.gateMode || 'muse_amanda_required'} · loop ${gov.loopStatus || 'active'}` : 'The live module list appears when Muse or Amanda answers.'}
              </p>
              <ul className="max-h-[32rem] space-y-2 overflow-auto pr-1" data-bot="master-gov-modules">
                {(gov?.modules ?? []).map((mod) => (
                  <li key={mod.id} className="uml-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3" data-bot={`master-gov-module-${mod.id}`}>
                    <div>
                      <p className="text-sm font-medium">{mod.name}</p>
                      <p className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">Wave {mod.wave} · {mod.status} · {mod.liveEnabled ? 'live' : 'off'}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="uml-nav" data-bot={`master-gov-approve-${mod.id}`} disabled={Boolean(busyGov)} onClick={() => void govern({ action: 'review_module', moduleId: mod.id, decision: 'approved', liveEnabled: true, note: 'Approved from Master Control.' }, mod.id)}>Approve</button>
                      <button type="button" className="uml-nav" data-bot={`master-gov-disable-${mod.id}`} disabled={Boolean(busyGov)} onClick={() => void govern({ action: 'review_module', moduleId: mod.id, decision: 'disabled', note: 'Disabled from Master Control.' }, mod.id)}>Disable</button>
                      <button type="button" className="uml-nav" data-bot={`master-gov-rollback-${mod.id}`} disabled={Boolean(busyGov)} onClick={() => void govern({ action: 'rollback', moduleId: mod.id, reason: 'Rolled back from Master Control.' }, mod.id)}>Roll back</button>
                    </div>
                  </li>
                ))}
              </ul>
              <div data-bot="master-live-flags">
                <p className="uml-kicker">Active feature flags</p>
                <p className="mt-2 text-sm">{pulse?.storefront.activeFeatureFlags.join(', ') || 'No flags are live yet.'}</p>
              </div>
              {isFeatureLive(controls, 'agent-communication-loop') && (
                <Plug component={slots?.AgentMeshDesk} bot="master-slot-agents" title="Agent mesh" detail="Communication between Muse, Amanda and Nora." />
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function PulseCard({
  bot,
  eyebrow,
  side,
  fallback,
}: {
  bot: string;
  eyebrow: string;
  side?: { name: string; status: string; detail: string };
  fallback: string;
}) {
  return (
    <article className="uml-panel rounded-3xl p-4" data-bot={bot} data-sync={side?.status ?? 'syncing'}>
      <p className="uml-kicker">{eyebrow}</p>
      <h2 className="mt-1 font-display text-3xl">{side?.name ?? fallback}</h2>
      <p className="mt-2 text-xs uppercase tracking-[0.18em] text-[var(--uml-gold)]">{side?.status ?? 'syncing'}</p>
      <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{side?.detail ?? 'Waiting for the synergy bus.'}</p>
    </article>
  );
}
