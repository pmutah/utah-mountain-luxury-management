import { noteGuestCount } from './note-party';
import { preferencePartyCount, type PreferenceCardInput } from './preference-choices';

export const QUICK_SURVEY_PARTY_QUESTION = 'How many people will be staying?';
export const QUICK_SURVEY_TEXT_MAX = 300;
export const QUICK_SURVEY_TEXT_FIELDS = [
  { key: 'occasion', label: 'What’s the occasion for your trip?', placeholder: 'Birthday, anniversary, family reunion, or just relaxing' },
  { key: 'favoriteDrinks', label: 'What are your favorite drinks?' },
  { key: 'favoriteCandy', label: 'What’s your favorite candy?' },
  { key: 'favoriteMovies', label: 'What are your favorite movies?' },
  { key: 'houseExcitement', label: 'What are you most excited about at the house?' },
] as const;

export type QuickSurveyTextKey = (typeof QUICK_SURVEY_TEXT_FIELDS)[number]['key'];
export type QuickSurveyAnswers = { partySize: number } & Partial<Record<QuickSurveyTextKey, string>>;
export type QuickSurveySubmission = { answers: QuickSurveyAnswers; completedAt: string };
export type PublicQuickSurvey = {
  guestName: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  partySize: number | null;
  completed: boolean;
};

export function quickSurveyPath(token: string): string {
  return `/stay/${encodeURIComponent(token)}/survey`;
}

export function guestPartySize(
  quick: QuickSurveySubmission | undefined,
  preferences: PreferenceCardInput | undefined,
  note: string | undefined,
): number | null {
  return quick?.answers.partySize ?? preferencePartyCount(preferences)?.guests ?? noteGuestCount(note);
}

export function validateQuickSurvey(value: unknown): { answers: QuickSurveyAnswers } | { error: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'Invalid survey.' };
  const raw = value as Record<string, unknown>;
  if (typeof raw.partySize !== 'number' || !Number.isSafeInteger(raw.partySize) || raw.partySize < 1) {
    return { error: 'Enter the number of people staying as a whole number of 1 or more.' };
  }
  const answers: QuickSurveyAnswers = { partySize: raw.partySize };
  for (const { key } of QUICK_SURVEY_TEXT_FIELDS) {
    const text = raw[key];
    if (text === undefined || text === '') continue;
    if (typeof text !== 'string' || text.trim().length > QUICK_SURVEY_TEXT_MAX) {
      return { error: `Keep each optional answer to ${QUICK_SURVEY_TEXT_MAX} characters or fewer.` };
    }
    if (text.trim()) answers[key] = text.trim();
  }
  return { answers };
}
