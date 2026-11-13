import { calendarMonths, type CalendarCheckout } from '../lib/cleaner-calendar';
import { confirmButtonLabel } from '../lib/cleaner-pay';
import type { HouseId } from '../lib/market/types';

const HOUSE: Record<HouseId, { en: string; es: string }> = {
  ranch: { en: 'Ranch', es: 'Rancho' },
  lindon: { en: 'Lindon', es: 'Lindon' },
  river: { en: 'River', es: 'Río' },
};

const WEEKDAYS = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  es: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
};

/**
 * Month grid of checkout days. A day with no checkout is only the date. Guest names are not a prop.
 */
export function CleanerCalendar({
  from,
  days,
  checkouts,
  confirmed,
  confirmsKnown,
  payLine,
  lang,
  busy,
  onConfirm,
}: {
  from: string;
  days: number;
  checkouts: readonly CalendarCheckout[];
  confirmed: readonly { house: string; checkout: string }[];
  confirmsKnown: boolean;
  payLine: (house: HouseId, checkout: string) => string | null;
  lang: 'en' | 'es';
  busy: string | null;
  onConfirm: (house: HouseId, checkout: string) => void;
}) {
  const months = calendarMonths(from, days, checkouts);
  const title = lang === 'es' ? 'Salidas' : 'Checkouts';
  return (
    <section className="mt-6" data-bot="clean-calendar">
      <h2 className="font-display text-xl text-[#1d1a15]">{title}</h2>
      {!confirmsKnown && (
        <p className="mt-2 text-sm text-[#5d564b]" data-bot="clean-confirm-unread">
          {lang === 'es'
            ? 'No se pudo leer qué fechas confirmó. Esta lista no está vacía.'
            : 'Which dates she confirmed could not be read. This list is not empty.'}
        </p>
      )}
      <div className="mt-3 space-y-5">
        {months.map((month) => {
          const heading = new Date(`${month.month}-01T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          });
          return (
            <div key={month.month} data-bot="clean-month">
              <h3 className="text-sm font-semibold text-[#3d382f]">{heading}</h3>
              <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wide text-[#8a6f2f]">
                {WEEKDAYS[lang].map((day) => (
                  <div key={day}>{day}</div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1">
                {month.weeks.flat().map((cell, index) => {
                  if (!cell) return <div key={`${month.month}-pad-${index}`} />;
                  const day = Number(cell.iso.slice(8));
                  if (!cell.inWindow || cell.houses.length === 0) {
                    return (
                      <div
                        key={cell.iso}
                        data-bot="clean-day-blank"
                        data-date={cell.iso}
                        className="min-h-11 rounded-lg px-1 py-1 text-left text-xs text-[#b3aa9c]"
                      >
                        {day}
                      </div>
                    );
                  }
                  return (
                    <div key={cell.iso} data-bot="clean-day" data-date={cell.iso} className="min-h-11 rounded-lg bg-[#f7f3ea] p-1 text-left">
                      <p className="text-xs font-semibold text-[#1d1a15]">{day}</p>
                      {cell.houses.map((house) => {
                        const isOn = confirmed.some((row) => row.house === house && row.checkout === cell.iso);
                        const key = `${house}:${cell.iso}`;
                        const line = payLine(house, cell.iso);
                        return (
                          <div key={house} className="mt-1">
                            <button
                              type="button"
                              disabled={!confirmsKnown || isOn || busy === key}
                              data-bot="clean-confirm"
                              data-house={house}
                              data-checkout={cell.iso}
                              data-confirmed={isOn ? 'yes' : 'no'}
                              onClick={() => onConfirm(house, cell.iso)}
                              className="min-h-11 w-full rounded-lg border border-[#cfc6b6] bg-white px-1 py-2 text-left text-[10px] leading-tight text-[#1d1a15]"
                            >
                              <span className="block font-semibold">{HOUSE[house][lang]}</span>
                              <span className="block">{confirmButtonLabel(isOn, lang)}</span>
                            </button>
                            {line && (
                              <p className="mt-1 text-[10px] leading-tight text-[#5d564b]" data-bot="clean-pay-line" data-house={house}>
                                {line}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
