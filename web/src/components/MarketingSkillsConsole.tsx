import { useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarSearch, MapPin, MessageSquare, Moon, Share2, ShieldCheck, Sparkles, Sun, Users } from 'lucide-react';
import { MARKETING_SKILLS } from '../lib/marketing-skills-types';
import type { ChannelAttribution, CreativeVariant, MarketingDashboard, MarketingHouseId } from '../lib/marketing-skills-types';

const THEMES = {
  pine: {
    '--uml-bg': '#07110f',
    '--uml-card': 'rgba(16, 36, 33, 0.92)',
    '--uml-line': 'rgba(212, 181, 106, 0.28)',
    '--uml-ink': '#f4f1ea',
    '--uml-muted': '#8fa39c',
    '--uml-gold': '#d4b56a',
    '--uml-gold-ink': '#1a1408',
    '--uml-glacier': '#3d8f8a',
    '--uml-surface-2': 'rgba(26, 51, 48, 0.92)',
    '--uml-danger': '#c4554a',
    '--uml-success': '#7dcea0',
  },
  snow: {
    '--uml-bg': '#f6f3ec',
    '--uml-card': 'rgba(255, 253, 248, 0.94)',
    '--uml-line': 'rgba(28, 43, 39, 0.12)',
    '--uml-ink': '#1c2b27',
    '--uml-muted': '#5e6f6a',
    '--uml-gold': '#8c6b2f',
    '--uml-gold-ink': '#fffdf8',
    '--uml-glacier': '#2e7a76',
    '--uml-surface-2': 'rgba(255, 253, 248, 0.98)',
    '--uml-danger': '#9b3b34',
    '--uml-success': '#1f7a4d',
  },
} as const;

type ThemeName = keyof typeof THEMES;

const ICONS = [Users, CalendarSearch, Share2, Sparkles, BarChart3, MessageSquare, MapPin, ShieldCheck, MessageSquare] as const;

function money(value: number | null): string {
  if (value == null || Number.isNaN(value)) return '—';
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function percent(value: number | null): string {
  if (value == null) return '—';
  return `${Math.round(value * 100)}%`;
}

export function MarketingSkillsConsole({
  theme,
  endpoint = '/api/marketing/skills',
  initialDashboard = null,
}: {
  theme?: ThemeName;
  endpoint?: string;
  initialDashboard?: MarketingDashboard | null;
}) {
  const [themeName, setThemeName] = useState<ThemeName>(theme ?? 'pine');
  const [dashboard, setDashboard] = useState<MarketingDashboard | null>(initialDashboard);
  const [house, setHouse] = useState<MarketingHouseId>(initialDashboard?.multivariate.house ?? 'river');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (theme) setThemeName(theme);
  }, [theme]);

  useEffect(() => {
    if (theme) return;
    const root = document.documentElement;
    const pull = () => setThemeName(root.dataset.theme === 'snow' ? 'snow' : 'pine');
    pull();
    const observer = new MutationObserver(pull);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, [theme]);

  useEffect(() => {
    if (initialDashboard) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(endpoint, { credentials: 'include' });
        const payload = await response.json() as { dashboard?: MarketingDashboard; error?: string };
        if (cancelled) return;
        if (!response.ok || !payload.dashboard) {
          setError(payload.error ?? 'The marketing suite could not be read.');
          return;
        }
        setDashboard(payload.dashboard);
        setHouse(payload.dashboard.multivariate.house);
      } catch {
        if (!cancelled) setError('The marketing suite could not be read.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [endpoint, initialDashboard]);

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await response.json() as { dashboard?: MarketingDashboard; error?: string };
      if (!response.ok || !payload.dashboard) {
        setError(payload.error ?? 'That action did not finish.');
        return;
      }
      setDashboard(payload.dashboard);
      setHouse(payload.dashboard.multivariate.house);
    } catch {
      setError('That action did not finish. Nothing was charged.');
    } finally {
      setBusy(false);
    }
  }

  const variants = useMemo(() => {
    const rows = dashboard?.multivariate.variants ?? [];
    return [...rows].sort((a, b) => {
      if (a.status === 'winner') return -1;
      if (b.status === 'winner') return 1;
      return b.bayesian.center - a.bayesian.center;
    }).slice(0, 6);
  }, [dashboard]);

  const maxRoas = Math.max(1, ...(dashboard?.attribution.channels.map((row) => row.roas ?? 0) ?? [1]));

  return (
    <section
      data-bot="marketing-skills-console"
      data-theme={themeName}
      data-uml-marketing="skills"
      aria-label="Nine skill marketing console"
      className="rounded-[28px] p-4 sm:p-6"
      style={{ ...THEMES[themeName], background: 'var(--uml-bg)', color: 'var(--uml-ink)' }}
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--uml-gold)]">Utah Mountain Luxury</p>
          <h2 className="font-display text-4xl leading-none mt-1">Marketing genius</h2>
          <p className="mt-2 max-w-xl text-sm text-[var(--uml-muted)]">
            Nine skills, one hard daily cap. Active and autonomous. Nothing here waits on an approval click, and nothing is charged by opening this desk.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-bot="marketing-theme-pine" className="rounded-full border border-[var(--uml-line)] px-3 py-2 text-xs" onClick={() => setThemeName('pine')}>
            <Moon className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" /> Alpine Pine
          </button>
          <button type="button" data-bot="marketing-theme-snow" className="rounded-full border border-[var(--uml-line)] px-3 py-2 text-xs" onClick={() => setThemeName('snow')}>
            <Sun className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" /> Fresh Snow
          </button>
          <button type="button" data-bot="marketing-run-suite" className="uml-gold-btn rounded-full px-4 py-2 text-sm" disabled={busy} onClick={() => void post({ action: 'run_full_suite' })}>
            {busy ? 'Running' : 'Run the suite'}
          </button>
        </div>
      </header>

      {error ? <p className="mt-4 text-sm text-[var(--uml-danger)]" data-bot="marketing-error">{error}</p> : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {MARKETING_SKILLS.map((skill, index) => {
          const live = dashboard?.skills.find((row) => row.id === skill.id);
          const Icon = ICONS[index] ?? Sparkles;
          return (
            <article key={skill.id} className="uml-panel rounded-3xl p-4" data-bot={`marketing-skill-${skill.id}`}>
              <div className="flex items-center justify-between gap-3">
                <Icon className="h-4 w-4 text-[var(--uml-gold)]" aria-hidden="true" />
                <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">Active · Autonomous</span>
              </div>
              <h3 className="font-display text-2xl mt-2">{skill.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{live?.summary ?? skill.detail}</p>
            </article>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="uml-panel rounded-3xl p-4 sm:p-5" data-bot="marketing-multivariate-lab" aria-label="Multivariate creative lab">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-3xl">Creative lab</h3>
            <div className="flex gap-2">
              <select
                data-bot="marketing-lab-house"
                className="rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm"
                value={house}
                onChange={(event) => setHouse(event.target.value as MarketingHouseId)}
              >
                <option value="river">River House</option>
                <option value="ranch">Ranch House</option>
                <option value="lindon">Lindon House</option>
              </select>
              <button type="button" data-bot="marketing-generate-matrix" className="rounded-full border border-[var(--uml-line)] px-3 py-2 text-sm" disabled={busy} onClick={() => void post({ action: 'generate_multivariate', house })}>
                Generate
              </button>
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--uml-muted)]">
            {dashboard ? `${dashboard.multivariate.eventName} · ${dashboard.multivariate.variants.length} variants · creative dollars divide the same cap` : 'The lab loads with the suite.'}
          </p>
          <ul className="mt-4 grid gap-3">
            {variants.map((variant) => (
              <li key={variant.id}>
                <VariantCard variant={variant} winner={variant.id === dashboard?.multivariate.winnerId} />
              </li>
            ))}
          </ul>
        </section>

        <section className="uml-panel rounded-3xl p-4 sm:p-5" data-bot="marketing-attribution" aria-label="Booked night attribution">
          <h3 className="font-display text-3xl">Booked nights and ROAS</h3>
          <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="marketing-cap-meter">
            Planned {money(dashboard?.channelPlan.allocatedUsd ?? null)} of {money(dashboard?.hardGlobalSpendCapUsd ?? null)}. Charged {money(dashboard?.channelPlan.chargedThisRunUsd ?? 0)}.
          </p>
          <div className="mt-4 grid gap-3" data-bot="marketing-roas-chart">
            {(dashboard?.attribution.channels ?? []).map((row) => (
              <RoasRow key={row.channel} row={row} maxRoas={maxRoas} />
            ))}
          </div>
          <button type="button" data-bot="marketing-rebalance" className="mt-4 rounded-full border border-[var(--uml-line)] px-3 py-2 text-sm" disabled={busy} onClick={() => void post({ action: 'rebalance_budgets' })}>
            Rebalance inside the cap
          </button>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="uml-panel rounded-3xl p-4 sm:p-5" data-bot="marketing-retargeting" aria-label="Retargeting">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-3xl">Retargeting</h3>
            <button type="button" data-bot="marketing-run-retargeting" className="rounded-full border border-[var(--uml-line)] px-3 py-2 text-sm" disabled={busy} onClick={() => void post({ action: 'run_retargeting' })}>
              Refresh
            </button>
          </div>
          <ul className="mt-4 grid gap-3">
            {(dashboard?.retargeting ?? []).slice(0, 4).map((row) => (
              <li key={row.id} className="rounded-2xl border border-[var(--uml-line)] p-3" data-bot={`marketing-retarget-${row.candidateId}`}>
                <p className="text-sm">{row.kind === 'past_guest' ? 'One-year return' : 'Abandoned quote'} · {row.house}</p>
                <p className="mt-1 text-xs text-[var(--uml-muted)]">{row.eligible ? 'Eligible, not sent' : row.reason}</p>
              </li>
            ))}
            {(dashboard?.retargeting.length ?? 0) === 0 ? <li className="text-sm text-[var(--uml-muted)]">No warm pool is loaded. Nothing will be sent.</li> : null}
          </ul>
        </section>

        <section className="uml-panel rounded-3xl p-4 sm:p-5" data-bot="marketing-partnerships" aria-label="Partnership pipeline">
          <h3 className="font-display text-3xl">Partnerships</h3>
          <ul className="mt-4 grid gap-3">
            {(dashboard?.partnerships ?? []).map((row) => (
              <li key={row.id} className="rounded-2xl border border-[var(--uml-line)] p-3" data-bot={`marketing-partner-${row.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm">{row.organization}</p>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">{row.delivered ? 'Delivered' : row.stage}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--uml-muted)]">{row.reason}</p>
                <button type="button" className="mt-2 text-xs text-[var(--uml-gold)]" data-bot={`marketing-launch-${row.id}`} disabled={busy} onClick={() => void post({ action: 'launch_partnership', partnershipId: row.id })}>
                  Queue outreach
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="uml-panel mt-4 rounded-3xl p-4 sm:p-5" data-bot="marketing-seo" aria-label="Local SEO and reviews">
        <h3 className="font-display text-3xl">Local search and reviews</h3>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {(dashboard?.seo.keywords ?? []).map((keyword) => (
            <li key={keyword.query} className="rounded-2xl border border-[var(--uml-line)] p-3" data-bot="marketing-seo-keyword">
              <p className="text-sm">{keyword.query}</p>
              <p className="mt-1 text-xs text-[var(--uml-muted)]">{keyword.onPage}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-[var(--uml-muted)]" data-bot="marketing-review-policy">{dashboard?.seo.policy}</p>
      </section>

      <section className="uml-panel mt-4 rounded-3xl p-4 sm:p-5" data-bot="marketing-briefing" aria-label="Daily phone briefing">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-3xl">Daily phone briefing</h3>
          <button type="button" data-bot="marketing-compose-briefing" className="rounded-full border border-[var(--uml-line)] px-3 py-2 text-sm" disabled={busy} onClick={() => void post({ action: 'compose_briefing' })}>
            Compose
          </button>
        </div>
        <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]" data-bot="marketing-briefing-meta">
          {dashboard?.briefing.voiceReady ? 'Voice ready' : 'Not voice ready'} · {dashboard?.briefing.estimatedSpeakSeconds ?? '—'} sec · Muse, Amanda, Nora
        </p>
        <p className="mt-3 text-sm leading-relaxed" data-bot="marketing-briefing-script">{dashboard?.briefing.script ?? 'The briefing appears after the suite is read.'}</p>
      </section>
    </section>
  );
}

function VariantCard({ variant, winner }: { variant: CreativeVariant; winner: boolean }) {
  return (
    <article
      data-bot={winner ? 'marketing-winner' : `marketing-variant-${variant.id}`}
      className="rounded-2xl border p-3"
      style={{ borderColor: winner ? 'var(--uml-gold)' : 'var(--uml-line)', background: winner ? 'var(--uml-surface-2)' : 'transparent' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">{variant.headline}</p>
        <span className="rounded-full border border-[var(--uml-line)] px-2 py-1 text-[10px] uppercase tracking-[0.12em]" data-bot="marketing-confidence">{variant.badge}</span>
      </div>
      <p className="mt-2 text-xs text-[var(--uml-muted)]">{variant.luxuryAngle}</p>
      <p className="mt-1 text-xs">{variant.valueProp}</p>
      <p className="mt-2 text-xs text-[var(--uml-gold)]">{variant.cta} · {money(variant.allocatedUsd)}</p>
    </article>
  );
}

function RoasRow({ row, maxRoas }: { row: ChannelAttribution; maxRoas: number }) {
  const width = row.roas == null ? 0 : Math.max(4, Math.round((row.roas / maxRoas) * 100));
  return (
    <div data-bot={`marketing-roas-${row.channel}`}>
      <div className="flex justify-between gap-3 text-xs">
        <span>{row.channel}</span>
        <span className="uml-num text-[var(--uml-muted)]">
          {row.roas == null ? 'No observed return' : `${row.roas.toFixed(2)}x`} · CPBN {money(row.cpbnUsd)} · {percent(row.reinvestmentWeight)}
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-[var(--uml-surface-2)]">
        <div className="h-2 rounded-full bg-[var(--uml-gold)]" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
