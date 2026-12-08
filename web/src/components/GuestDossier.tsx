import { useMemo, useState } from 'react';
import {
  PROPERTIES,
  type GuestPreferenceAnswers,
  type GuestSurveyRecord,
  type Reservation,
} from '../lib/api';
import { guestArrivalLine } from '../lib/arrival';
import { guestDepartureLine } from '../lib/departure';
import { guestDossierHash } from '../lib/bot-nav';
import { currentDayIso } from '../lib/months';
import type { QuickSurveySubmission } from '../lib/quick-guest-survey';

function daysUntil(iso: string) {
  const today = new Date(`${currentDayIso()}T00:00:00`).getTime();
  const then = new Date(`${iso}T00:00:00`).getTime();
  return Math.round((then - today) / 86400000);
}

function checklist(answers?: GuestPreferenceAnswers, quick?: QuickSurveySubmission) {
  if (!answers && !quick) return ['No preference card on file yet.'];
  const lines: string[] = [];
  if (quick?.answers.party) lines.push(`Group: ${quick.answers.party}.`);
  if (quick?.answers.arrivalLeave) lines.push(`Arrival and departure: ${quick.answers.arrivalLeave}.`);
  if (quick?.answers.food) lines.push(`Food: ${quick.answers.food}.`);
  if (quick?.answers.plans) lines.push(`Plans: ${quick.answers.plans}.`);
  if (quick?.answers.anythingElse) lines.push(quick.answers.anythingElse.endsWith('.') ? quick.answers.anythingElse : `${quick.answers.anythingElse}.`);
  if (!answers) return lines.length ? lines : ['Quick guest survey completed.'];
  if (answers.houseTemp) lines.push(`Set the thermostat to ${answers.houseTemp}.`);
  if (answers.favoriteAlcohol || answers.alcoholPrefs) {
    lines.push(`Stock ${answers.favoriteAlcohol || answers.alcoholPrefs}.`);
  }
  if (answers.favoriteNaDrink || answers.naDrinkPrefs) {
    lines.push(`Have ${answers.favoriteNaDrink || answers.naDrinkPrefs} chilled.`);
  }
  if (answers.extraPillows) lines.push(`Extra pillows: ${answers.extraPillows}.`);
  if (answers.allergies) lines.push(`Allergies: ${answers.allergies}.`);
  if (answers.dogs && answers.dogs !== 'no') lines.push(`Dogs: ${answers.dogs}.`);
  const arrival = guestArrivalLine(answers.arrivalWindow);
  if (arrival) lines.push(arrival);
  const departure = guestDepartureLine(answers.earlyLate);
  if (departure) lines.push(departure);
  if (answers.smileItem) lines.push(`Leave ${answers.smileItem}.`);
  if (lines.length === 0) lines.push('Preference card is on file, with nothing to stage.');
  return lines;
}

function thankYou(name: string, property: string, checkIn: string, checkOut: string) {
  return `Dear ${name},\n\nThank you for staying at ${property} from ${checkIn} to ${checkOut}. The house is quieter without you. When you are ready to come back, tell us the dates and we will hold them.\n\nWith care,\nUtah Mountain Luxury`;
}

export function GuestDossier({
  reservations,
  surveys,
}: {
  reservations: Reservation[];
  surveys: GuestSurveyRecord[];
}) {
  const [copied, setCopied] = useState<string | null>(null);
  // The guest name is a label, not a key. Two bookings under the same name must not share answers.
  const dossiers = useMemo(
    () => [...reservations].sort((a, b) => b.checkIn.localeCompare(a.checkIn)).slice(0, 8),
    [reservations],
  );
  const byStay = useMemo(() => new Map(surveys.map((survey) => [survey.reservationId, survey])), [surveys]);

  if (dossiers.length === 0) return null;

  return (
    <section className="space-y-3">
      <div>
        <p className="uml-kicker">Guest dossiers</p>
        <h2 className="font-display text-3xl">How they like the house</h2>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {dossiers.map((latest) => {
          const name = latest.guestName || 'Guest';
          const property = PROPERTIES[latest.propertyId]?.name ?? latest.propertyId;
          const until = daysUntil(latest.checkIn);
          const survey = byStay.get(latest.id);
          const answers = survey?.answers;
          const note = thankYou(name, property, latest.checkIn, latest.checkOut);
          const soon = until >= 0 && until <= 3;
          return (
            <article key={latest.id} className="uml-panel rounded-3xl p-5 space-y-3">
              <div className="flex justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl">
                    <a href={guestDossierHash(latest.id)} data-bot="guest-dossier-open" className="underline decoration-[var(--uml-gold)] underline-offset-4">
                      {name}
                    </a>
                  </h3>
                  <p className="text-xs text-[var(--uml-muted)]">
                    {property} · {latest.checkIn} to {latest.checkOut}
                  </p>
                </div>
                {soon && <p className="uml-kicker text-[var(--uml-gold)]">Arrives in {until}d</p>}
              </div>
              <ul className="text-sm space-y-1">
                {checklist(answers, survey?.quickSurvey).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {answers?.anythingElse && (
                <p className="text-sm italic text-[var(--uml-muted)]">“{answers.anythingElse}”</p>
              )}
              <button
                type="button"
                className="uml-nav"
                onClick={() => {
                  void navigator.clipboard.writeText(note).then(() => {
                    setCopied(latest.id);
                  });
                }}
              >
                {copied === latest.id ? 'Thank-you copied' : 'Copy thank-you note'}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
