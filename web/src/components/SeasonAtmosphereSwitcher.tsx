import { useEffect, useMemo, useRef, useState } from 'react';
import { Droplets, Leaf, Snowflake, Sun, Waves } from 'lucide-react';
import { denverToday } from '../lib/market/dates';
import {
  SEASON_TITLES,
  seasonalExperienceFor,
  type AmbientKind,
  type DatasetSeason,
  type SeasonChoice,
  type SeasonExperience,
  type SeasonHouse,
} from '../lib/seasonal-experience';
import { usePublicConditions } from '../lib/public-conditions';

const CHOICES: readonly { id: SeasonChoice; label: string; icon: typeof Sun }[] = [
  { id: 'live', label: 'Live Today', icon: Sun },
  { id: 'ski', label: SEASON_TITLES.ski, icon: Snowflake },
  { id: 'spring', label: SEASON_TITLES.spring, icon: Droplets },
  { id: 'river', label: SEASON_TITLES.river, icon: Waves },
  { id: 'fall', label: SEASON_TITLES.fall, icon: Leaf },
];

const HOUSE_LABEL: Record<SeasonHouse, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  all: 'All three houses',
};

const AMBIENT_LABEL: Record<AmbientKind, string> = {
  powder: 'Falling powder',
  mist: 'Canyon mist',
  fireflies: 'Summer fireflies',
  embers: 'Aspen embers',
};

type Particle = {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  phase: number;
  tint: number;
};

function hash(index: number, salt: number): number {
  const raw = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return raw - Math.floor(raw);
}

function makeParticles(kind: AmbientKind): Particle[] {
  const count = kind === 'fireflies' ? 22 : kind === 'mist' ? 26 : kind === 'embers' ? 36 : 52;
  const particles: Particle[] = [];
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x: hash(i, 1),
      y: hash(i, 2),
      r: 0.7 + hash(i, 3) * (kind === 'fireflies' ? 2.4 : 1.5),
      speed: 0.06 + hash(i, 4) * (kind === 'mist' ? 0.08 : 0.2),
      drift: (hash(i, 5) - 0.5) * 0.35,
      phase: hash(i, 6) * Math.PI * 2,
      tint: hash(i, 7),
    });
  }
  return particles;
}

function paintAmbient(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  kind: AmbientKind,
  particles: Particle[],
  time: number,
  theme: 'noir' | 'snow',
  animate: boolean,
) {
  ctx.clearRect(0, 0, width, height);
  const clock = animate ? time : 0;
  for (const particle of particles) {
    const sway = Math.sin(clock * 0.001 + particle.phase) * particle.drift;
    let x = (particle.x + sway) * width;
    let y = particle.y * height;
    if (animate) {
      if (kind === 'fireflies') {
        x = (particle.x + Math.sin(clock * 0.0004 + particle.phase) * 0.08) * width;
        y = (particle.y + Math.cos(clock * 0.00035 + particle.phase) * 0.06) * height;
      } else if (kind === 'mist') {
        y = ((particle.y - ((clock * particle.speed) / 8000) % 1) + 1) % 1;
        y *= height;
      } else {
        y = ((particle.y + ((clock * particle.speed) / 5000) % 1) % 1) * height;
      }
    }

    if (kind === 'powder') {
      ctx.fillStyle = theme === 'snow' ? 'rgba(70, 96, 112, 0.35)' : 'rgba(244, 248, 252, 0.72)';
      ctx.beginPath();
      ctx.arc(x, y, particle.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'embers') {
      const gold = particle.tint > 0.55;
      ctx.fillStyle = gold ? 'rgba(212, 160, 64, 0.55)' : 'rgba(176, 64, 42, 0.5)';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(particle.phase + clock * 0.0004);
      ctx.fillRect(-particle.r, -particle.r * 0.4, particle.r * 2.2, particle.r * 0.8);
      ctx.restore();
    } else if (kind === 'fireflies') {
      const alpha = 0.15 + (Math.sin(clock * 0.003 + particle.phase) + 1) * 0.28;
      ctx.fillStyle = `rgba(214, 228, 120, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, particle.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = theme === 'snow' ? 'rgba(90, 130, 124, 0.16)' : 'rgba(186, 214, 206, 0.16)';
      ctx.beginPath();
      ctx.arc(x, y, particle.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

/**
 * Lets a guest preview Winter Powder, Spring Runoff, Summer River, or Autumn Aspens
 * against Live Today. Sets `document.documentElement.dataset.season` so the accent palette follows.
 */
export function SeasonAtmosphereSwitcher({
  house,
  checkIn,
  value,
  onSeasonChange,
}: {
  house: SeasonHouse;
  checkIn?: string;
  value?: SeasonChoice;
  onSeasonChange?: (season: DatasetSeason, source: 'live' | 'preview') => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onChangeRef = useRef(onSeasonChange);
  onChangeRef.current = onSeasonChange;

  const [uncontrolled, setUncontrolled] = useState<SeasonChoice>('live');
  const [ambientOn, setAmbientOn] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [theme, setTheme] = useState<'noir' | 'snow'>('noir');
  const choice = value ?? uncontrolled;
  const conditions = usePublicConditions();

  const weather = useMemo(() => {
    if (conditions.kind !== 'live') return undefined;
    const houseId = house === 'all' ? 'river' : house;
    const day =
      conditions.data.houses.find((row) => row.id === houseId)?.days[0] ?? conditions.data.sundance?.days[0];
    return {
      snow48: conditions.data.sundance?.snow48 ?? null,
      forecast: day?.short ?? null,
    };
  }, [conditions, house]);

  const experience: SeasonExperience = seasonalExperienceFor(choice, house, checkIn, {
    today: denverToday(),
    weather,
  });

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.season;
    const owned = experience.season;
    const apply = () => {
      if (root.dataset.season !== owned) root.dataset.season = owned;
    };
    apply();
    onChangeRef.current?.(owned, experience.source);
    const observer = new MutationObserver(apply);
    observer.observe(root, { attributes: true, attributeFilter: ['data-season'] });
    return () => {
      observer.disconnect();
      if (root.dataset.season === owned && previous !== owned) {
        if (previous) root.dataset.season = previous;
        else delete root.dataset.season;
      }
    };
  }, [experience.season, experience.source]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pull = () => {
      setReduced(query.matches);
      if (query.matches) setAmbientOn(false);
    };
    pull();
    query.addEventListener('change', pull);
    return () => query.removeEventListener('change', pull);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const pull = () => setTheme(root.dataset.theme === 'snow' ? 'snow' : 'noir');
    pull();
    const observer = new MutationObserver(pull);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ambientOn) return;
    const particles = makeParticles(experience.ambient);
    const paint = (time: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const widthPx = Math.round(rect.width * dpr);
      const heightPx = Math.round(rect.height * dpr);
      if (canvas.width !== widthPx || canvas.height !== heightPx) {
        canvas.width = widthPx;
        canvas.height = heightPx;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintAmbient(ctx, rect.width, rect.height, experience.ambient, particles, time, theme, !reduced);
    };

    if (reduced) {
      paint(0);
      return;
    }
    let frame = 0;
    let stopped = false;
    const loop = (time: number) => {
      if (stopped) return;
      paint(time);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [ambientOn, reduced, experience.ambient, theme]);

  const daylight = experience.daylight;

  return (
    <section
      className="uml-panel relative overflow-hidden rounded-3xl p-5 sm:p-6"
      data-bot="season-atmosphere-switcher"
      data-house={house}
      data-season={experience.season}
      data-season-source={experience.source}
    >
      {ambientOn ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-70"
          data-bot="season-ambient-canvas"
        />
      ) : null}

      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="uml-kicker">{experience.kicker}</p>
            <h2 className="font-display mt-1 text-3xl">{experience.title}</h2>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">
              {HOUSE_LABEL[house]}. Picture the season you are actually visiting, even if today is a different one.
            </p>
          </div>
          <button
            type="button"
            data-bot="season-ambient-toggle"
            aria-pressed={ambientOn}
            onClick={() => setAmbientOn((on) => !on)}
            className={`rounded-full border px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] ${chipClass(ambientOn)}`}
          >
            {ambientOn ? `${AMBIENT_LABEL[experience.ambient]} on` : 'Ambient off'}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Season">
          {CHOICES.map((option) => {
            const Icon = option.icon;
            const selected = choice === option.id;
            return (
              <button
                key={option.id}
                type="button"
                data-bot={`season-choice-${option.id}`}
                aria-pressed={selected}
                onClick={() => {
                  setUncontrolled(option.id);
                  if (value === undefined) return;
                  const next = seasonalExperienceFor(option.id, house, checkIn, { today: denverToday(), weather });
                  onSeasonChange?.(next.season, next.source);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${chipClass(selected)}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {option.label}
              </button>
            );
          })}
        </div>

        <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="season-preview-note">
          {experience.previewNote}
        </p>

        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          <article className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/55 p-4" data-bot="season-highlight">
            <p className="uml-kicker">Signature</p>
            <p className="mt-2 text-sm leading-relaxed">{experience.highlight}</p>
          </article>

          <article className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/55 p-4" data-bot="season-climate">
            <p className="uml-kicker">Elevation and daylight</p>
            <p className="mt-2 text-sm leading-relaxed">{experience.climate}</p>
            {daylight ? (
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs" data-bot="season-daylight">
                <div>
                  <dt className="uppercase tracking-[0.14em] text-[var(--uml-muted)]">Sunrise</dt>
                  <dd className="uml-num mt-0.5">{daylight.sunrise}</dd>
                </div>
                <div>
                  <dt className="uppercase tracking-[0.14em] text-[var(--uml-muted)]">Alpenglow</dt>
                  <dd className="uml-num mt-0.5">{daylight.goldenHourStart}</dd>
                </div>
                <div>
                  <dt className="uppercase tracking-[0.14em] text-[var(--uml-muted)]">Sunset</dt>
                  <dd className="uml-num mt-0.5">{daylight.sunset}</dd>
                </div>
                <div>
                  <dt className="uppercase tracking-[0.14em] text-[var(--uml-muted)]">Stars</dt>
                  <dd className="uml-num mt-0.5">{daylight.stargazingStart}</dd>
                </div>
              </dl>
            ) : null}
            <p className="mt-3 text-xs text-[var(--uml-muted)]" data-bot="season-moon">
              {experience.moonLine}
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/55 p-4" data-bot="season-pack">
            <p className="uml-kicker">What to pack</p>
            <ul className="mt-2 space-y-2">
              {experience.pack.map((item) => (
                <li key={item.item} className="text-sm" data-bot="season-pack-item">
                  <span className="font-medium">{item.item}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--uml-muted)]">{item.why}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>

        <p
          className="mt-3 rounded-2xl border border-[var(--uml-line)] px-4 py-3 text-xs leading-relaxed text-[var(--uml-muted)]"
          data-bot="season-road-note"
        >
          {experience.roadNote}
        </p>
      </div>
    </section>
  );
}
