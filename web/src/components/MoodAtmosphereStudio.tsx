import { useEffect, useState } from 'react';
import { Flame, Gem, Mountain, Sparkles } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  HOUSE_LABEL,
  PROPERTY_MOODS,
  applyPropertyMood,
  moodCallouts,
  recallMood,
  rememberMood,
  type MoodId,
} from '../lib/property-moods';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * One click sets data-uml-mood plus --uml-mood-glow and --uml-mood-accent.
 */
const MOOD_CSS = `
[data-bot="mood-atmosphere-studio"] {
  color: var(--uml-ink);
  background:
    radial-gradient(120% 80% at 0% 0%, color-mix(in srgb, var(--uml-mood-glow, var(--uml-gold)) 28%, transparent), transparent 55%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
}
html[data-uml-mood="fireside"] {
  font-family: var(--uml-mood-font, var(--font-display)), Georgia, serif;
}
html[data-theme="snow"] [data-bot="mood-atmosphere-studio"] {
  box-shadow: 0 18px 40px rgba(28, 43, 39, 0.08);
}
:root:not([data-theme="snow"]) [data-bot="mood-atmosphere-studio"] {
  box-shadow: var(--uml-shadow);
}
[data-bot="mood-atmosphere-studio"] .mood-glow {
  background: var(--uml-mood-glow, var(--uml-gold));
  transition: background 400ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="mood-atmosphere-studio"] .mood-glow,
  [data-bot="mood-atmosphere-studio"] button {
    transition: none !important;
    animation: none !important;
  }
}
`;

const ICONS = { fireside: Flame, spa: Sparkles, basecamp: Mountain, gala: Gem } as const;

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

export function MoodAtmosphereStudio({ house: initialHouse = 'river' }: { house?: HouseId }) {
  const [house, setHouse] = useState<HouseId>(initialHouse);
  const [seenHouse, setSeenHouse] = useState(initialHouse);
  const [active, setActive] = useState<MoodId | null>(() => recallMood());
  const [theme, setTheme] = useState<'Alpine Pine' | 'Fresh Snow'>(() =>
    document.documentElement.dataset.theme === 'snow' ? 'Fresh Snow' : 'Alpine Pine',
  );
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (initialHouse !== seenHouse) {
    setSeenHouse(initialHouse);
    setHouse(initialHouse);
  }

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setReduced(media.matches);
    media.addEventListener('change', onMotion);
    const root = document.documentElement;
    const onTheme = () => setTheme(root.dataset.theme === 'snow' ? 'Fresh Snow' : 'Alpine Pine');
    const observer = new MutationObserver(onTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      media.removeEventListener('change', onMotion);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    applyPropertyMood(active, { reducedMotion: reduced });
  }, [active, reduced, theme]);

  function choose(id: MoodId) {
    setActive(id);
    rememberMood(id);
    applyPropertyMood(id, { reducedMotion: reduced });
  }

  const callouts = moodCallouts(active ?? 'fireside', house);

  return (
    <section data-bot="mood-atmosphere-studio" data-themes="alpine-pine fresh-snow" className="rounded-3xl p-5 sm:p-7" aria-label="Property mood">
      <style>{MOOD_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Mood atmosphere</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Four ways the mountain can feel</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
            Alpine Pine and Fresh Snow both stay legible. A mood sets the glow and the evening. It does not change a reservation.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          <span className="mood-glow inline-block h-3 w-3 rounded-full" aria-hidden="true" />
          <span>{theme}</span>
          <span>{reduced ? 'Motion off' : 'Motion on'}</span>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House for these suggestions">
        {HOUSES.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`mood-house-${id}`}
            aria-pressed={house === id}
            onClick={() => setHouse(id)}
            className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em] ${house === id ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border-[var(--uml-line)] text-[var(--uml-muted)]'}`}
          >
            {HOUSE_LABEL[id]}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {PROPERTY_MOODS.map((item) => {
          const Icon = ICONS[item.id];
          const on = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-bot={`mood-${item.id}`}
              aria-pressed={on}
              onClick={() => choose(item.id)}
              className={`rounded-2xl border p-4 text-left ${on ? 'border-[var(--uml-mood-accent,var(--uml-gold))]' : 'border-[var(--uml-line)]'}`}
              style={{ background: on ? 'color-mix(in srgb, var(--uml-mood-glow, var(--uml-gold)) 16%, var(--uml-card))' : 'transparent' }}
            >
              <span className="flex items-center gap-2 text-[var(--uml-gold)]">
                <Icon size={16} aria-hidden="true" />
                <span className="text-[11px] uppercase tracking-[0.18em]">{item.kicker}</span>
              </span>
              <span className="mt-2 block font-display text-2xl text-[var(--uml-ink)]">{item.title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-[var(--uml-muted)]">{item.summary}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2" aria-live="polite">
        {callouts.map((callout) => (
          <article key={callout.id} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/80 p-4" data-bot={`mood-callout-${callout.id}`}>
            <h3 className="font-display text-xl text-[var(--uml-ink)]">{callout.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{callout.detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
