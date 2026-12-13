import { useEffect, useState } from 'react';
import { Mic, Volume2, VolumeX } from 'lucide-react';
import { applyTheme } from '../lib/theme';
import { applyPropertyMood, rememberMood } from '../lib/property-moods';
import {
  ASK_NORA_EVENT,
  AVAILABILITY_EVENT,
  OPEN_TOUR_EVENT,
  VOICE_EXAMPLES,
  VOICE_REPLIES_START_ON,
  followVoiceIntent,
  parseVoiceCommand,
  recognitionConstructor,
  speakReply,
  voiceInputMode,
  type SpeechRecognitionHandle,
  type VoiceIntent,
} from '../lib/voice-navigator';

/**
 * Alpine Pine is the dark theme. Fresh Snow is html[data-theme="snow"].
 * SpeechRecognition and webkitSpeechRecognition drive the mic.
 * speechSynthesis stays quiet until spoken replies are turned on.
 */
const VOICE_CSS = `
[data-bot="voice-first-navigator"] { color: var(--uml-ink); background: var(--uml-card); border: 1px solid var(--uml-line); }
html[data-theme="snow"] [data-bot="voice-first-navigator"] { box-shadow: 0 18px 40px rgba(28, 43, 39, 0.08); }
@media (prefers-reduced-motion: reduce) {
  [data-bot="voice-first-navigator"] button { transition: none !important; animation: none !important; }
}
`;

function fillNora(question: string) {
  const field = document.querySelector<HTMLTextAreaElement | HTMLInputElement>('[data-bot="stay-concierge-input"]');
  if (field) {
    const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(field, question);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
    return;
  }
  window.dispatchEvent(new CustomEvent(ASK_NORA_EVENT, { detail: { question } }));
}

function scrollTo(selector: string) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.querySelector(selector)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
}

export function VoiceFirstNavigator() {
  const [draft, setDraft] = useState('');
  const [intent, setIntent] = useState<VoiceIntent | null>(null);
  const [voiceMode, setVoiceMode] = useState(VOICE_REPLIES_START_ON);
  const [listening, setListening] = useState(false);
  const [mode] = useState<'speech' | 'text'>(() => voiceInputMode());
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => setReduced(media.matches);
    media.addEventListener('change', onMotion);
    return () => media.removeEventListener('change', onMotion);
  }, []);

  function run(utterance: string) {
    const next = parseVoiceCommand(utterance);
    setIntent(next);
    followVoiceIntent(next, {
      assign: (href) => window.location.assign(href),
      applyMood: (mood) => {
        rememberMood(mood);
        applyPropertyMood(mood, { reducedMotion: reduced });
      },
      applyTheme: (choice) => {
        applyTheme(choice);
      },
      askNora: (question) => fillNora(question),
      openTour: (house) => {
        window.dispatchEvent(new CustomEvent(OPEN_TOUR_EVENT, { detail: { house, target: 'spatial-house-tour' } }));
        scrollTo('[data-bot="spatial-house-tour"]');
      },
      openAvailability: (month, house) => {
        window.dispatchEvent(new CustomEvent(AVAILABILITY_EVENT, { detail: { month, house } }));
        scrollTo('[data-bot="availability-heatmap"]');
      },
      showCompare: () => {
        scrollTo('[data-bot="voice-compare"]');
      },
    });
    const synth = window.speechSynthesis;
    if (synth) {
      speakReply(next.spoken, voiceMode, {
        cancel: () => synth.cancel(),
        speak: (text) => {
          const utter = new SpeechSynthesisUtterance(text);
          utter.rate = 0.92;
          synth.speak(utter);
        },
      });
    }
  }

  function listen() {
    const Ctor = recognitionConstructor();
    if (!Ctor) return;
    const recog: SpeechRecognitionHandle = new Ctor();
    recog.lang = 'en-US';
    recog.interimResults = false;
    recog.maxAlternatives = 1;
    recog.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setDraft(transcript);
        run(transcript);
      }
    };
    recog.onerror = () => setListening(false);
    recog.onend = () => setListening(false);
    setListening(true);
    try {
      recog.start();
    } catch {
      setListening(false);
    }
  }

  const compare = intent?.kind === 'compare' ? intent : null;

  return (
    <section data-bot="voice-first-navigator" data-themes="alpine-pine fresh-snow" className="rounded-3xl p-5 sm:p-7" aria-label="Voice concierge">
      <style>{VOICE_CSS}</style>
      <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Voice-first concierge</p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Ask the mountain in a sentence</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
        Alpine Pine and Fresh Snow both keep this readable. Spoken replies stay off until you turn them on.
        {mode === 'text' ? ' This browser has no speech recognition, so the concierge reads what you type.' : ' The microphone uses SpeechRecognition when you tap it.'}
      </p>
      <form
        className="mt-5 flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          run(draft);
        }}
      >
        <label className="sr-only" htmlFor="uml-voice-command">
          Concierge request
        </label>
        <input
          id="uml-voice-command"
          data-bot="voice-command"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Show me the River House"
          className="min-w-0 flex-1 rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-4 py-3 text-sm text-[var(--uml-ink)]"
        />
        <button type="submit" data-bot="voice-submit" className="rounded-full bg-[var(--uml-gold)] px-5 py-3 text-sm font-semibold text-[var(--uml-gold-ink)]">
          Ask
        </button>
        {mode === 'speech' ? (
          <button type="button" data-bot="voice-listen" aria-pressed={listening} onClick={listen} className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-3 text-sm text-[var(--uml-ink)]">
            <Mic size={16} aria-hidden="true" />
            {listening ? 'Listening' : 'Speak'}
          </button>
        ) : null}
        <button
          type="button"
          data-bot="voice-replies"
          aria-pressed={voiceMode}
          onClick={() => {
            const next = !voiceMode;
            setVoiceMode(next);
            if (!next) window.speechSynthesis?.cancel();
          }}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-3 text-sm text-[var(--uml-ink)]"
        >
          {voiceMode ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
          {voiceMode ? 'Spoken replies on' : 'Spoken replies off'}
        </button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        {VOICE_EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-left text-xs text-[var(--uml-muted)]"
            onClick={() => {
              setDraft(example);
              run(example);
            }}
          >
            {example}
          </button>
        ))}
      </div>
      <div className="mt-5 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/80 p-4" aria-live="polite" data-bot="voice-result">
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]">{intent?.spoken ?? 'Your request will show here. Spoken replies stay muted.'}</p>
        {compare ? (
          <ul className="mt-3 space-y-2" data-bot="voice-compare">
            {compare.fits.map((fit) => (
              <li key={fit.house} className="text-sm text-[var(--uml-muted)]">
                {fit.line}
              </li>
            ))}
            {compare.together ? <li className="text-sm text-[var(--uml-muted)]">{compare.together.line}</li> : null}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
