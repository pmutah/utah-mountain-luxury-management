import {
  GUEST_JOURNEY_STAGES,
  journeyStageHref,
  resolveNextBestAction,
  type GuestJourneyContext,
  type GuestPage,
} from '../lib/luxury-ux-flow';
import type { HouseId } from '../lib/market/types';

export type GuestJourneyRailProps = {
  page: GuestPage;
  houseId?: HouseId | null;
  datesChosen?: boolean;
  guestsChosen?: boolean;
  preferencesReady?: boolean;
  stayHref?: string;
  className?: string;
};

/**
 * A five-step ribbon: Discover, Match House, 30-Min Hold, Prepare Stay, Canyon Arrival.
 * The current step comes from the same resolver as the floating dock.
 * On-stay checklists inside the guest app stay separate from this ribbon.
 */
export function GuestJourneyRail({
  page,
  houseId = null,
  datesChosen = false,
  guestsChosen = false,
  preferencesReady = false,
  stayHref,
  className = '',
}: GuestJourneyRailProps) {
  const context: GuestJourneyContext = {
    page,
    houseId,
    datesChosen,
    guestsChosen,
    preferencesReady,
    stayHref,
  };
  const current = resolveNextBestAction(context);
  const currentIndex = GUEST_JOURNEY_STAGES.findIndex((stage) => stage.id === current.stageId);
  const stepNumber = currentIndex + 1;

  return (
    <nav className={`uml-journey ${className}`.trim()} aria-label="Your stay, step by step" data-bot="guest-journey-rail">
      <p className="uml-sr">
        {`Step ${stepNumber} of ${GUEST_JOURNEY_STAGES.length}. ${GUEST_JOURNEY_STAGES[currentIndex]?.label ?? 'Discover'}.`}
      </p>
      <div className="uml-journey-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${current.progress / 100})` }} />
      </div>
      <ol className="uml-journey-rail">
        {GUEST_JOURNEY_STAGES.map((stage, index) => {
          const state = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'upcoming';
          return (
            <li key={stage.id}>
              <a
                href={journeyStageHref(stage.id, context)}
                data-state={state}
                data-bot={`guest-journey-${stage.id}`}
                className="uml-pill uml-focus-ring"
                aria-current={state === 'current' ? 'step' : undefined}
              >
                {stage.label}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
