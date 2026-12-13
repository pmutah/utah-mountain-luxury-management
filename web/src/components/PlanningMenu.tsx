import React from 'react';

const sections = [
  ['Plan your trip', 'compare dates split itinerary rooms layout wedding retreat policies direct checklist packing'],
  ['Getting here', 'logistics prearrival travel errands carpool passes gear mobility altitude safety'],
  ['Food & drink', 'outfitters dining meals grill coffee allergy harvest vendors sweet_treats drinks_tasting provisions'],
  ['Family & friends', 'traditions games scavenger kids teens pets couples workation adventures evenings wellness'],
  ['On the mountain', 'ski trails cycling trail_rides vertical blooms_falls snow_play running_fitness ohv_backcountry scenic_lifts wildlife_birding nature'],
  ['Water & sports', 'river paddle golf angling boating_marinas thermal_springs gameday_tournaments courts_discgolf'],
  ['Scenic outings', 'drives excursions bucket_list park_extensions picnic_overlooks geology_caves aerial_flight photos darksky almanac'],
  ['Local life & culture', 'events indoor snowday culture live_arts museums_campus local_shopping heritage_trains film_locations farms_rodeo maker_studios'],
] as const;

type Choice<Id extends string> = readonly [Id, string];

export function PlanningMenu<Id extends string>({ title, bot, choices, value, onSelect, shortcuts, hidden }: {
  title: string;
  bot: string;
  choices: readonly Choice<Id>[];
  value: Id;
  onSelect: (id: Id) => void;
  shortcuts: readonly NoInfer<Id>[];
  hidden?: NoInfer<Id>;
}): React.ReactElement {
  const available = choices.filter(([id]) => id !== hidden);
  const groups = new Map<string, Choice<Id>[]>(sections.map(([name]) => [name, []]));
  for (const choice of available) {
    const name = sections.find(([, ids]) => ids.split(' ').includes(choice[0]))?.[0] ?? 'More guides';
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(choice);
  }
  return (
    <div className="space-y-3" role="group" aria-label={title}>
      <p className="uml-kicker">{title}</p>
      <div className="flex flex-wrap items-center gap-2">
        {shortcuts.map((id) => {
          const choice = available.find(([key]) => key === id);
          if (!choice) return null;
          return (
            <button key={id} type="button" data-bot={`${bot}-${id}`} aria-pressed={value === id}
              onClick={() => onSelect(id)}
              className={`min-h-11 rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm motion-safe:transition-colors ${value === id ? 'uml-gold-btn' : 'hover:border-[var(--uml-gold)]'}`}>
              {choice[1]}
            </button>
          );
        })}
      </div>
      <label className="block max-w-md text-sm text-[var(--uml-muted)]">
        All guides
        <select data-bot={`${bot}-menu`} value={value} className="mt-1 block min-h-11 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-3 text-[var(--uml-ink)]"
          onChange={(event) => {
            const choice = available.find(([id]) => id === event.target.value);
            if (choice) onSelect(choice[0]);
          }}>
          {[...groups].map(([name, rows]) => rows.length > 0 && (
            <optgroup key={name} label={name}>
              {rows.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
    </div>
  );
}
