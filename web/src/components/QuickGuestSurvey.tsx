import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import {
  QUICK_SURVEY_PARTY_QUESTION,
  QUICK_SURVEY_TEXT_FIELDS,
  QUICK_SURVEY_TEXT_MAX,
  validateQuickSurvey,
  type PublicQuickSurvey,
  type QuickSurveyTextKey,
} from '../lib/quick-guest-survey';

const INPUT = 'mt-1 w-full rounded-xl border border-white/20 bg-white/5 px-3 py-2.5 text-base text-white placeholder:text-white/40';

export function QuickGuestSurvey({ token }: { token: string }) {
  const [stay, setStay] = useState<PublicQuickSurvey | null>(null);
  const [partySize, setPartySize] = useState('');
  const [text, setText] = useState<Partial<Record<QuickSurveyTextKey, string>>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void api.getQuickGuestSurvey(token).then((result) => {
      if (!active) return;
      setStay(result);
      setPartySize(result.partySize === null ? '' : String(result.partySize));
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : 'This survey could not be opened.');
    });
    return () => { active = false; };
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stay || stay.completed || saving) return;
    const result = validateQuickSurvey({ ...text, partySize: Number(partySize) });
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.submitQuickGuestSurvey(token, result.answers);
      setStay({ ...stay, completed: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your answers. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="guest-survey min-h-screen bg-[#07110f] px-5 py-10 text-[#f6f1e8]" data-bot="quick-guest-survey">
      <div className="mx-auto max-w-lg space-y-5">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#d4b56a]">Utah Mountain Luxury</p>
        <h1 className="font-display text-4xl">{stay?.completed ? 'Thank you!' : 'Quick Guest Survey'}</h1>
        {!stay && <p role={error ? 'alert' : 'status'}>{error || 'Opening your survey…'}</p>}
        {stay?.completed && <p role="status">Your answers are saved for your stay at {stay.propertyName}.</p>}
        {stay && !stay.completed && (
          <>
            <p className="text-sm text-white/75">Hi {stay.guestName.trim().split(/\s+/)[0] || 'there'}! Tell us a little about your stay at {stay.propertyName} ({stay.checkIn} to {stay.checkOut}). Only the first answer is required.</p>
            <form className="space-y-4" onSubmit={(event) => void submit(event)}>
              <label className="block text-sm">
                {QUICK_SURVEY_PARTY_QUESTION}
                <input
                  type="number"
                  name="partySize"
                  min={1}
                  step={1}
                  required
                  value={partySize}
                  onChange={(event) => setPartySize(event.target.value)}
                  className={INPUT}
                />
              </label>
              {QUICK_SURVEY_TEXT_FIELDS.map(({ key, label, ...field }) => (
                <label key={key} className="block text-sm">
                  {label}
                  <input
                    type="text"
                    name={key}
                    maxLength={QUICK_SURVEY_TEXT_MAX}
                    placeholder={'placeholder' in field ? field.placeholder : undefined}
                    value={text[key] ?? ''}
                    onChange={(event) => setText((previous) => ({ ...previous, [key]: event.target.value }))}
                    className={INPUT}
                  />
                </label>
              ))}
              {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
              <button type="submit" disabled={saving} className="min-h-11 rounded-full bg-[#d4b56a] px-6 py-2.5 font-semibold text-[#07110f] disabled:opacity-50">
                {saving ? 'Saving…' : 'Send answers'}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
