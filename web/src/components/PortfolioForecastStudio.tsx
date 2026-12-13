/**
 * Owner-side 12-month cash-flow studio.
 *
 * Alpine Pine and Fresh Snow both come from the shared tokens (`--uml-*`). The studio only renders
 * `forecastPortfolio`. A partner read-only view passes `hideLindon` and the hidden house never enters
 * the chart, the tables, or the notes.
 */
import { useMemo, useState } from 'react';
import {
  DEFAULT_FORECAST_START,
  DEFAULT_RESERVE_PCT,
  FORECAST_LIMITS,
  SCENARIO_ORDER,
  SCENARIO_PRESETS,
  forecastPortfolio,
  formatForecastMoney,
  formatOccupancyBps,
  type ForecastMoney,
  type ForecastScenarioId,
  type PortfolioForecast,
} from '../lib/portfolio-forecast';

export type PortfolioForecastStudioProps = {
  /** Partner read-only view. Passed through so a hidden house stays out of the render. */
  hideLindon?: boolean;
};

const MONEY_COLUMNS: { key: keyof ForecastMoney; label: string; title: string }[] = [
  { key: 'grossCents', label: 'Gross', title: 'Gross booking revenue' },
  { key: 'cleaningCents', label: 'Cleaning', title: 'Cleaning allowance' },
  { key: 'managementFeeCents', label: 'Fee', title: 'Management fee' },
  { key: 'operatingCents', label: 'Operating', title: 'Operating allowance' },
  { key: 'utilityCents', label: 'Utilities', title: 'Utility allowance' },
  { key: 'reserveCents', label: 'Reserve', title: 'Capex and maintenance reserve' },
  { key: 'netDistributableCents', label: 'Net', title: 'Net distributable cash' },
  { key: 'brandonCents', label: 'Brandon & Stephanie', title: 'Management fee plus share of net' },
  { key: 'toddCents', label: 'Todd', title: 'Half of the Ranch and River net' },
];

export function PortfolioForecastStudio({ hideLindon = false }: PortfolioForecastStudioProps) {
  const [scenario, setScenario] = useState<ForecastScenarioId>('base');
  const [occupancyDeltaPts, setOccupancyDeltaPts] = useState(0);
  const [adrDeltaPct, setAdrDeltaPct] = useState(0);
  const [directMixPct, setDirectMixPct] = useState(SCENARIO_PRESETS.base.directMixPct);
  const [reservePct, setReservePct] = useState(DEFAULT_RESERVE_PCT);
  const [startMonth, setStartMonth] = useState(DEFAULT_FORECAST_START);

  const forecast = useMemo(
    () =>
      forecastPortfolio({
        scenario,
        occupancyDeltaPts,
        adrDeltaPct,
        directMixPct,
        reservePct,
        startMonth,
        hideLindon,
      }),
    [scenario, occupancyDeltaPts, adrDeltaPct, directMixPct, reservePct, startMonth, hideLindon],
  );

  function selectScenario(next: ForecastScenarioId) {
    setScenario(next);
    setOccupancyDeltaPts(0);
    setAdrDeltaPct(0);
    setDirectMixPct(SCENARIO_PRESETS[next].directMixPct);
  }

  const costCents = forecast.totals.cleaningCents + forecast.totals.operatingCents + forecast.totals.utilityCents;
  const reconciled =
    forecast.totals.brandonCents +
    forecast.totals.toddCents +
    forecast.totals.cleaningCents +
    forecast.totals.operatingCents +
    forecast.totals.utilityCents +
    forecast.totals.reserveCents;

  const cards: { bot: string; label: string; value: string; gold?: boolean }[] = [
    { bot: 'portfolio-forecast-gross', label: 'Gross booking revenue', value: formatForecastMoney(forecast.totals.grossCents) },
    { bot: 'portfolio-forecast-fee', label: 'Management fee', value: formatForecastMoney(forecast.totals.managementFeeCents) },
    { bot: 'portfolio-forecast-costs', label: 'Operating, cleaning, utilities', value: formatForecastMoney(costCents) },
    { bot: 'portfolio-forecast-reserve-total', label: 'Capex reserve', value: formatForecastMoney(forecast.totals.reserveCents) },
    { bot: 'portfolio-forecast-net', label: 'Net distributable', value: formatForecastMoney(forecast.totals.netDistributableCents), gold: true },
    { bot: 'portfolio-forecast-brandon', label: 'Brandon & Stephanie', value: formatForecastMoney(forecast.totals.brandonCents), gold: true },
    { bot: 'portfolio-forecast-todd', label: 'Todd', value: formatForecastMoney(forecast.totals.toddCents), gold: true },
    {
      bot: 'portfolio-forecast-nights',
      label: 'Occupied nights',
      value: `${forecast.totals.occupiedNights} / ${forecast.totals.days}`,
    },
  ];

  return (
    <section
      data-bot="portfolio-forecast-studio"
      data-scenario={forecast.scenario}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-mutates-books="no"
      aria-label="Twelve month owner cash flow forecast"
      className="uml-panel rounded-3xl p-5 sm:p-8"
    >
      <p className="uml-kicker">Planning forecast</p>
      <h2 className="font-display mt-1 text-3xl text-[var(--uml-ink)] sm:text-4xl">Owner cash flow, next 12 months</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="portfolio-forecast-disclaimer">
        {forecast.disclaimer}
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="portfolio-forecast-split">
        {forecast.splitNote}
      </p>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Seasonal scenario">
        {SCENARIO_ORDER.map((id) => {
          const preset = SCENARIO_PRESETS[id];
          const selected = scenario === id;
          return (
            <button
              key={id}
              type="button"
              data-bot={`portfolio-forecast-scenario-${id}`}
              aria-pressed={selected}
              onClick={() => selectScenario(id)}
              className="uml-nav border"
              style={
                selected
                  ? { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' }
                  : { borderColor: 'var(--uml-line)', color: 'var(--uml-muted)' }
              }
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      <p className="mt-3 max-w-3xl text-sm text-[var(--uml-muted)]">{forecast.scenarioDetail}</p>
      <p className="mt-1 text-xs text-[var(--uml-muted)]">Choosing a scenario resets occupancy, ADR, and direct mix.</p>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <label className="block text-xs text-[var(--uml-muted)]">
          First month
          <input
            className="mt-2 block w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
            data-bot="portfolio-forecast-start"
            type="month"
            min="2026-01"
            max="2032-12"
            value={startMonth}
            aria-label="First month of the forecast"
            onChange={(event) => {
              const next = event.target.value;
              setStartMonth(/^\d{4}-\d{2}$/.test(next) ? next : DEFAULT_FORECAST_START);
            }}
          />
        </label>
        <Slider
          bot="portfolio-forecast-occupancy"
          label="Occupancy sensitivity"
          valueLabel={`${occupancyDeltaPts > 0 ? `+${occupancyDeltaPts}` : occupancyDeltaPts} pts`}
          min={FORECAST_LIMITS.occupancyDeltaMin}
          max={FORECAST_LIMITS.occupancyDeltaMax}
          value={occupancyDeltaPts}
          onChange={setOccupancyDeltaPts}
        />
        <Slider
          bot="portfolio-forecast-adr"
          label="ADR sensitivity"
          valueLabel={`${adrDeltaPct > 0 ? `+${adrDeltaPct}` : adrDeltaPct}%`}
          min={FORECAST_LIMITS.adrDeltaMin}
          max={FORECAST_LIMITS.adrDeltaMax}
          value={adrDeltaPct}
          onChange={setAdrDeltaPct}
        />
        <Slider
          bot="portfolio-forecast-direct-mix"
          label="Direct mix"
          valueLabel={`${directMixPct}%`}
          min={FORECAST_LIMITS.directMixMin}
          max={FORECAST_LIMITS.directMixMax}
          value={directMixPct}
          onChange={setDirectMixPct}
        />
        <Slider
          bot="portfolio-forecast-reserve"
          label="Capex reserve"
          valueLabel={`${reservePct}% of gross`}
          min={FORECAST_LIMITS.reserveMin}
          max={FORECAST_LIMITS.reserveMax}
          value={reservePct}
          onChange={setReservePct}
        />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <article
            key={card.bot}
            data-bot={card.bot}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-3"
          >
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">{card.label}</p>
            <p className={`font-display uml-num mt-1 text-2xl ${card.gold ? 'text-[var(--uml-gold)]' : 'text-[var(--uml-ink)]'}`}>
              {card.value}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">Cash by month</h3>
          <div className="flex gap-4 text-xs text-[var(--uml-muted)]" data-bot="portfolio-forecast-legend">
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-sm" style={{ background: 'var(--uml-gold)' }} />
              Brandon & Stephanie
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-sm" style={{ background: 'var(--uml-glacier)' }} />
              Todd
            </span>
          </div>
        </div>
        <div className="mt-3 overflow-x-auto">
          <CashFlowChart forecast={forecast} />
        </div>
      </div>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-left text-sm" data-bot="portfolio-forecast-waterfall">
          <caption className="pb-3 text-left text-xs text-[var(--uml-muted)]">
            Partner waterfall for the year. {forecast.waterfallNote}
          </caption>
          <thead>
            <tr className="border-b border-[var(--uml-line)] text-xs uppercase tracking-[0.12em] text-[var(--uml-muted)]">
              <th scope="col" className="px-2 py-2 font-normal">House</th>
              <th scope="col" className="px-2 py-2 font-normal">Occ.</th>
              <th scope="col" className="px-2 py-2 font-normal">ADR</th>
              {MONEY_COLUMNS.map((column) => (
                <th key={column.key} scope="col" title={column.title} className="px-2 py-2 text-right font-normal">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {forecast.houses.map((house) => (
              <tr key={house.houseId} className="border-b border-[var(--uml-line)]" data-bot={`portfolio-forecast-house-${house.houseId}`}>
                <th scope="row" className="px-2 py-2 text-left font-normal text-[var(--uml-ink)]">
                  {house.houseName}
                  <span className="mt-0.5 block text-xs text-[var(--uml-muted)]">{house.ownershipLabel}</span>
                </th>
                <td className="uml-num px-2 py-2 text-[var(--uml-ink)]">{formatOccupancyBps(house.occupancyBps)}</td>
                <td className="uml-num whitespace-nowrap px-2 py-2 text-[var(--uml-ink)]">{formatForecastMoney(house.adrCents)}</td>
                <MoneyCells row={house} />
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr data-bot="portfolio-forecast-year">
              <th scope="row" className="px-2 py-2 text-left font-normal text-[var(--uml-ink)]">Year</th>
              <td className="uml-num px-2 py-2 text-[var(--uml-ink)]">{formatOccupancyBps(forecast.totals.occupancyBps)}</td>
              <td className="px-2 py-2" />
              <MoneyCells row={forecast.totals} />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm" data-bot="portfolio-forecast-months">
          <caption className="pb-3 text-left text-xs text-[var(--uml-muted)]">
            Portfolio cash by month. These rows sum to the year.
          </caption>
          <thead>
            <tr className="border-b border-[var(--uml-line)] text-xs uppercase tracking-[0.12em] text-[var(--uml-muted)]">
              <th scope="col" className="px-2 py-2 font-normal">Month</th>
              <th scope="col" className="px-2 py-2 font-normal">Occ.</th>
              {MONEY_COLUMNS.map((column) => (
                <th key={column.key} scope="col" title={column.title} className="px-2 py-2 text-right font-normal">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {forecast.months.map((month) => (
              <tr key={month.month} className="border-b border-[var(--uml-line)]" data-bot="portfolio-forecast-month" data-month={month.month}>
                <th scope="row" className="px-2 py-2 text-left font-normal text-[var(--uml-ink)]">{month.label}</th>
                <td className="uml-num px-2 py-2 text-[var(--uml-ink)]">{formatOccupancyBps(month.occupancyBps)}</td>
                <MoneyCells row={month} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p
        className="mt-4 text-xs text-[var(--uml-muted)]"
        data-bot="portfolio-forecast-reconcile"
        data-balanced={reconciled === forecast.totals.grossCents ? 'yes' : 'no'}
      >
        Brandon & Stephanie, Todd, cleaning, operating, utilities, and the reserve add to {formatForecastMoney(reconciled)}. Gross booking revenue is {formatForecastMoney(forecast.totals.grossCents)}.
      </p>
    </section>
  );
}

function Slider({
  bot,
  label,
  valueLabel,
  min,
  max,
  value,
  onChange,
}: {
  bot: string;
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block text-xs text-[var(--uml-muted)]">
      <span className="flex items-baseline justify-between gap-3">
        {label}
        <span className="uml-num text-[var(--uml-ink)]">{valueLabel}</span>
      </span>
      <input
        className="mt-2 block w-full accent-[var(--uml-gold)]"
        data-bot={bot}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueLabel}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function MoneyCells({ row }: { row: ForecastMoney }) {
  return MONEY_COLUMNS.map((column) => (
    <td key={column.key} className="uml-num whitespace-nowrap px-2 py-2 text-right text-[var(--uml-ink)]">
      {formatForecastMoney(row[column.key])}
    </td>
  ));
}

function CashFlowChart({ forecast }: { forecast: PortfolioForecast }) {
  const months = forecast.months;
  const width = 720;
  const height = 248;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 28;
  const innerH = height - padT - padB;
  const positives = months.flatMap((month) => [month.brandonCents, month.toddCents].map((cents) => Math.max(0, cents)));
  const negatives = months.flatMap((month) => [month.brandonCents, month.toddCents].map((cents) => Math.max(0, -cents)));
  const maxPos = Math.max(1, ...positives);
  const maxNeg = Math.max(0, ...negatives);
  const span = maxPos + maxNeg;
  const baseline = padT + (maxPos / span) * innerH;
  const slot = (width - padL - padR) / months.length;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Twelve month partner cash flow"
      data-bot="portfolio-forecast-chart"
      className="w-full min-w-[640px]"
    >
      <title>Twelve month partner cash flow. Gold is Brandon and Stephanie. Teal is Todd.</title>
      <line x1={padL} x2={width - padR} y1={baseline} y2={baseline} stroke="var(--uml-line)" />
      {months.map((month, index) => {
        const barW = Math.min(14, (slot - 12) / 2);
        const origin = padL + index * slot + (slot - barW * 2 - 3) / 2;
        const brandon = barBox(month.brandonCents, baseline, span, innerH);
        const todd = barBox(month.toddCents, baseline, span, innerH);
        return (
          <g key={month.month} data-bot="portfolio-forecast-bar" data-month={month.month}>
            <rect x={origin} y={brandon.y} width={barW} height={brandon.h} fill="var(--uml-gold)" rx={2}>
              <title>{`${month.label}: Brandon & Stephanie ${formatForecastMoney(month.brandonCents)}`}</title>
            </rect>
            <rect x={origin + barW + 3} y={todd.y} width={barW} height={todd.h} fill="var(--uml-glacier)" rx={2}>
              <title>{`${month.label}: Todd ${formatForecastMoney(month.toddCents)}`}</title>
            </rect>
            <text x={padL + index * slot + slot / 2} y={height - 8} textAnchor="middle" fill="var(--uml-muted)" fontSize="10">
              {month.shortLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function barBox(cents: number, baseline: number, span: number, innerH: number): { y: number; h: number } {
  const h = (Math.abs(cents) / span) * innerH;
  if (cents >= 0) return { y: baseline - h, h };
  return { y: baseline, h };
}
