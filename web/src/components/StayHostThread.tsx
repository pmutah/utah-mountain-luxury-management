import { useEffect, useState } from 'react';
import { api, type StayThreadMessage } from '../lib/api';

export function StayHostThread({
  token,
  embedded = false,
  readOnly = false,
}: {
  token: string;
  embedded?: boolean;
  readOnly?: boolean;
}) {
  const [title, setTitle] = useState('Guest thread');
  const [messages, setMessages] = useState<StayThreadMessage[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (embedded) return;
    void api
      .getStayGuide(token, true)
      .then((stay) => {
        if (stay.guestName) setTitle(`${stay.guestName} · ${stay.propertyName.replace(/^The /, '')}`);
      })
      .catch(() => setTitle('Guest thread'));
  }, [token, embedded]);

  useEffect(() => {
    let stop = false;
    let reading = false;
    const tick = () => {
      if (reading || document.visibilityState === 'hidden') return;
      reading = true;
      void api
        .getStayThread(token, true)
        .then((data) => {
          if (!stop) {
            setMessages(data.messages);
            setReadError(null);
          }
        })
        .catch((err: unknown) => {
          if (!stop) setReadError(err instanceof Error ? err.message : 'Could not load this thread.');
        })
        .finally(() => {
          reading = false;
        });
    };
    tick();
    const id = window.setInterval(tick, embedded ? 15_000 : 3_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [token, embedded]);

  async function send() {
    const reply = text.trim();
    if (!reply || readOnly || sending) return;
    setSending(true);
    setError(null);
    try {
      const result = await api.replyStayThread(token, reply);
      setMessages((prev) => [...(prev ?? []).filter((message) => message.id !== result.message.id), result.message]);
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send.');
    } finally {
      setSending(false);
    }
  }

  function dictate() {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setError('This browser has no dictation. Type the reply.');
      return;
    }
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.onresult = (event) => {
      const heard = event.results[0]?.[0]?.transcript ?? '';
      if (heard) setText((prev) => (prev ? `${prev} ${heard}` : heard));
    };
    rec.start();
  }

  return (
    <div className={embedded ? 'text-[var(--uml-ink)]' : 'min-h-screen bg-[#07110f] text-[#f6f1e8]'} data-bot="stay-host-thread">
      <div className={embedded ? '' : 'mx-auto flex min-h-screen max-w-md flex-col px-5 py-6'}>
        {embedded ? <h2 className="font-display text-2xl">Guest app messages</h2> : (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#d4b56a]">Nora</p>
            <h1 className="mt-2 font-display text-3xl">{title}</h1>
          </>
        )}
        <p className={`mt-2 text-sm ${embedded ? 'text-[var(--uml-muted)]' : 'text-white/60'}`}>
          {embedded ? 'Replies go to the Utah Mountain Luxury guest app.' : 'Your reply shows on their stay.'}
        </p>
        <div className={`mt-4 space-y-3 ${embedded ? 'max-h-96 overflow-y-auto' : 'flex-1'}`}>
          {readError && <p role="alert" className="text-sm text-rose-400">{readError}</p>}
          {!readError && !messages && <p role="status" className="text-sm opacity-70">Loading guest messages…</p>}
          {!readError && messages?.length === 0 && <p className="text-sm opacity-70">No guest app messages yet.</p>}
          {messages?.map((message) => (
            <p
              key={message.id}
              className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                message.from === 'host' ? 'bg-[#d4b56a]/15' : embedded ? 'bg-[var(--uml-surface-2)]' : 'bg-white/5'
              }`}
            >
              <span className="mb-1 flex flex-wrap items-baseline justify-between gap-1 text-[11px] font-semibold">
                <span>{message.from === 'host' ? 'Host' : 'Guest'}</span>
                <time dateTime={message.at} className="font-normal opacity-70">{new Date(message.at).toLocaleString()}</time>
              </span>
              <span className="block">{message.text}</span>
            </p>
          ))}
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-rose-400">{error}</p>}
        {!readOnly && <div className="mt-4 space-y-2 pb-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="I’ll bring wood around 8."
            aria-label="Reply to guest"
            data-bot="stay-host-reply"
            className={`w-full rounded-2xl border px-4 py-3 text-sm ${embedded ? 'border-[var(--uml-line)] bg-[var(--uml-surface-2)]' : 'border-white/15 bg-white/5'}`}
          />
          <div className="flex gap-2">
            <button type="button" onClick={dictate} className="rounded-full border border-white/15 px-4 py-3 text-sm">
              Speak
            </button>
            <button
              type="button"
              data-bot="stay-host-send"
              disabled={sending || !text.trim()}
              onClick={() => void send()}
              className="flex-1 rounded-full bg-[#d4b56a] px-4 py-3 text-sm font-semibold text-black disabled:opacity-40"
            >
              {sending ? 'Sending…' : 'Send to guest'}
            </button>
          </div>
        </div>}
      </div>
    </div>
  );
}

type SpeechRec = {
  lang: string;
  onresult: ((event: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
  start: () => void;
};
