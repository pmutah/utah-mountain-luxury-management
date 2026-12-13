import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Share2 } from 'lucide-react';
import { denverToday } from '../lib/market/dates';
import type { HouseId } from '../lib/market/types';
import { formatDayPill, formatRiverBadge, formatSundanceBadge, usePublicConditions } from '../lib/public-conditions';
import { HOUSE_LABEL } from '../lib/property-moods';
import {
  NARRATION_STARTS_ON,
  buildWelcomeReel,
  emptyConditions,
  kenBurnsFrame,
  parseWelcomeReelSearch,
  type ReelChapter,
  type ReelConditions,
} from '../lib/welcome-reel';

/**
 * Alpine Pine and Fresh Snow both read on the scrim.
 * html[data-theme="snow"] lightens the card. prefers-reduced-motion stops the Ken Burns drift.
 * Narration uses speechSynthesis only after the guest turns it on.
 */
const REEL_CSS = `
[data-bot="welcome-reel"] { color: var(--uml-ink); background: var(--uml-card); border: 1px solid var(--uml-line); }
html[data-theme="snow"] [data-bot="welcome-reel"] { box-shadow: 0 18px 40px rgba(28, 43, 39, 0.08); }
[data-bot="welcome-reel"] canvas { width: 100%; height: 100%; display: block; }
@media (prefers-reduced-motion: reduce) {
  [data-bot="welcome-reel"] canvas { transition: none !important; animation: none !important; }
}
`;

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

function drawChapter(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  chapter: ReelChapter,
  image: HTMLImageElement,
  frame: { scale: number; originX: number; originY: number },
  snow: boolean,
) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth || 960;
  const height = canvas.clientHeight || 540;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const ink = snow ? '#1c2b27' : '#f4f1ea';
  const wash = snow ? 'rgba(246, 243, 236, 0.78)' : 'rgba(7, 17, 15, 0.55)';
  if (image.complete && image.naturalWidth > 0) {
    const cover = Math.max(width / image.naturalWidth, height / image.naturalHeight) * frame.scale;
    const dw = image.naturalWidth * cover;
    const dh = image.naturalHeight * cover;
    ctx.drawImage(image, (width - dw) * frame.originX, (height - dh) * frame.originY, dw, dh);
  } else {
    ctx.fillStyle = snow ? '#efe8dc' : '#102421';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = wash;
  ctx.fillRect(0, height * 0.45, width, height * 0.55);
  ctx.fillStyle = ink;
  ctx.font = '600 12px Outfit, sans-serif';
  ctx.fillText(chapter.kicker.toUpperCase(), 28, height * 0.58);
  ctx.font = '500 36px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(chapter.title.slice(0, 42), 28, height * 0.68);
  ctx.font = '400 16px Outfit, sans-serif';
  const words = chapter.body.split(' ');
  let line = '';
  let y = height * 0.76;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width - 56) {
      ctx.fillText(line, 28, y);
      line = word;
      y += 22;
      if (y > height - 36) break;
    } else {
      line = next;
    }
  }
  if (line && y <= height - 28) ctx.fillText(line, 28, y);
  if (chapter.photo.renderingLabel) {
    ctx.font = '600 12px Outfit, sans-serif';
    ctx.fillText(chapter.photo.renderingLabel, 28, 32);
  }
}

export function PersonalizedWelcomeReel({ house: initialHouse = 'river' }: { house?: HouseId }) {
  const live = usePublicConditions();
  const opened = parseWelcomeReelSearch(typeof window === 'undefined' ? '' : window.location.search);
  const [guestName, setGuestName] = useState(opened?.active ? opened.guestName : 'Guest');
  const [house, setHouse] = useState<HouseId>(initialHouse);
  const [partySize, setPartySize] = useState(opened?.partySize ?? 4);
  const [checkIn, setCheckIn] = useState(opened?.checkIn ?? denverToday());
  const [playing, setPlaying] = useState(false);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [narration, setNarration] = useState(NARRATION_STARTS_ON);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [snow, setSnow] = useState(() => document.documentElement.dataset.theme === 'snow');
  const [shareNote, setShareNote] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reelKey = `${guestName}|${house}|${partySize}|${checkIn}`;
  const [seenReel, setSeenReel] = useState(reelKey);
  if (reelKey !== seenReel) {
    setSeenReel(reelKey);
    setChapterIndex(0);
    setPlaying(false);
  }

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setReduced(media.matches);
    media.addEventListener('change', onMotion);
    const root = document.documentElement;
    const onTheme = () => setSnow(root.dataset.theme === 'snow');
    const observer = new MutationObserver(onTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      media.removeEventListener('change', onMotion);
      observer.disconnect();
    };
  }, []);

  const conditions = useMemo<ReelConditions>(() => {
    if (live.kind === 'loading') return emptyConditions('loading');
    if (live.kind !== 'live') return emptyConditions('unread');
    const day = live.data.houses.find((row) => row.id === house)?.days[0];
    return {
      status: live.data.ok ? 'live' : 'unread',
      weatherLine: day ? formatDayPill(day) || null : null,
      snowLine: live.data.sundance ? formatSundanceBadge(live.data.sundance) : null,
      riverLine: formatRiverBadge(live.data.river),
    };
  }, [live, house]);

  const today = denverToday();
  const reel = useMemo(
    () => buildWelcomeReel({ guestName, house, partySize, checkIn, today, conditions }),
    [guestName, house, partySize, checkIn, today, conditions],
  );
  const chapter = reel.chapters[chapterIndex] ?? reel.chapters[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    const current = reel.chapters[chapterIndex];
    if (!canvas || !current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let stopped = false;
    let frame = 0;
    const image = new Image();
    const started = performance.now();
    const paint = (now: number) => {
      if (stopped) return;
      const progress = Math.min(1, (now - started) / current.durationMs);
      drawChapter(ctx, canvas, current, image, kenBurnsFrame(playing ? progress : 0, reduced), snow);
      if (!playing || progress < 1) {
        if (playing) frame = requestAnimationFrame(paint);
        return;
      }
      if (chapterIndex >= reel.chapters.length - 1) setPlaying(false);
      else setChapterIndex(chapterIndex + 1);
    };
    image.onload = () => {
      if (!stopped) drawChapter(ctx, canvas, current, image, kenBurnsFrame(0, reduced), snow);
    };
    image.src = current.photo.src;
    frame = requestAnimationFrame(paint);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [reel, chapterIndex, playing, reduced, snow]);

  useEffect(() => {
    if (!narration || !playing || !chapter) return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(`${chapter.title}. ${chapter.body}`);
    utter.rate = 0.92;
    synth.speak(utter);
    return () => synth.cancel();
  }, [narration, playing, chapter]);

  async function share() {
    const url = `${window.location.origin}${reel.sharePath}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareNote('Link copied for your group.');
    } catch {
      setShareNote(url);
    }
  }

  return (
    <section data-bot="welcome-reel" data-themes="alpine-pine fresh-snow" className="rounded-3xl p-5 sm:p-7" aria-label="Welcome reel">
      <style>{REEL_CSS}</style>
      <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Cinematic welcome</p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">A reel for this arrival</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Alpine Pine and Fresh Snow both sit behind the type. Photos come from the house gallery. River drawings stay labeled as architectural renderings.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Guest name
          <input value={guestName} onChange={(event) => setGuestName(event.target.value)} className="mt-1 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)]" />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Property
          <select value={house} onChange={(event) => setHouse(event.target.value as HouseId)} className="mt-1 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)]">
            {HOUSES.map((id) => (
              <option key={id} value={id}>
                {HOUSE_LABEL[id]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Party size
          <input type="number" min={1} value={partySize} onChange={(event) => setPartySize(Number(event.target.value))} className="mt-1 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)]" />
        </label>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Check-in
          <input type="date" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} className="mt-1 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)]" />
        </label>
      </div>
      <div className="relative mt-5 aspect-video overflow-hidden rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]">
        <canvas ref={canvasRef} role="img" aria-label={chapter ? `${chapter.title}. ${chapter.photo.renderingLabel ?? chapter.photo.caption}` : 'Welcome reel'} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="welcome-reel-play" onClick={() => setPlaying((value) => !value)} className="inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]">
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          data-bot="welcome-reel-replay"
          onClick={() => {
            setChapterIndex(0);
            setPlaying(true);
          }}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]"
        >
          <RotateCcw size={16} aria-hidden="true" />
          Replay
        </button>
        <button type="button" data-bot="welcome-reel-share" onClick={() => void share()} className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]">
          <Share2 size={16} aria-hidden="true" />
          Share Welcome Reel Link with Your Group
        </button>
        <button type="button" aria-pressed={narration} onClick={() => setNarration((value) => !value)} className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]">
          {narration ? 'Narration on' : 'Narration off'}
        </button>
      </div>
      <p className="mt-3 text-sm text-[var(--uml-muted)]" aria-live="polite">
        {shareNote || 'Narration uses this browser’s voice and stays off until you ask. The same script is ready for an ElevenLabs or video render. This page does not send it.'}
      </p>
      {chapter?.photo.renderingLabel ? <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]">{chapter.photo.renderingLabel}</p> : null}
    </section>
  );
}
