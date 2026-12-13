import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { api, type Reservation, type SharedWorkItem } from '../lib/api';
import { useSiteControl } from '../lib/site-control-client';
import {
  FEATURE_FLAGS_EVENT,
  canOpenFeatureBoard,
  choosePublicFlags,
  publicFlagOn,
  type ConfirmedPublic,
  type FeatureBoardViewer,
} from '../lib/platform/owner-feature-board';

const MasterCommandCenter = lazy(() =>
  import('./MasterCommandCenter').then((m) => ({ default: m.MasterCommandCenter })),
);
const OwnerFeatureBoard = lazy(() =>
  import('./OwnerFeatureBoard').then((m) => ({ default: m.OwnerFeatureBoard })),
);
const SmartHomeDesk = lazy(() =>
  import('./SmartHomeDesk').then((m) => ({ default: m.SmartHomeDesk })),
);
const ConciergeBudgetDesk = lazy(() =>
  import('./ConciergeBudgetDesk').then((m) => ({ default: m.ConciergeBudgetDesk })),
);
const AgentMeshDesk = lazy(() =>
  import('./AgentMeshDesk').then((m) => ({ default: m.AgentMeshDesk })),
);
const IntegrationsHub = lazy(() =>
  import('./IntegrationsHub').then((m) => ({ default: m.IntegrationsHub })),
);
const MarketingSkillsConsole = lazy(() =>
  import('./MarketingSkillsConsole').then((m) => ({ default: m.MarketingSkillsConsole })),
);
const MarketingGeniusDesk = lazy(() =>
  import('./MarketingGeniusDesk').then((m) => ({ default: m.MarketingGeniusDesk })),
);
const SeasonalMaintenanceDesk = lazy(() =>
  import('./SeasonalMaintenanceDesk').then((m) => ({ default: m.SeasonalMaintenanceDesk })),
);
const EnergyScheduleDesk = lazy(() =>
  import('./EnergyScheduleDesk').then((m) => ({ default: m.EnergyScheduleDesk })),
);
const IncidentPlaybookDesk = lazy(() =>
  import('./IncidentPlaybookDesk').then((m) => ({ default: m.IncidentPlaybookDesk })),
);
const DamageEvidenceDesk = lazy(() =>
  import('./DamageEvidenceDesk').then((m) => ({ default: m.DamageEvidenceDesk })),
);
const WelcomeBinderStudio = lazy(() =>
  import('./WelcomeBinderStudio').then((m) => ({ default: m.WelcomeBinderStudio })),
);
const TurnoverVaultDesk = lazy(() =>
  import('./TurnoverVaultDesk').then((m) => ({ default: m.TurnoverVaultDesk })),
);
const RestockInventoryDesk = lazy(() =>
  import('./RestockInventoryDesk').then((m) => ({ default: m.RestockInventoryDesk })),
);
const LinenLifecycleDesk = lazy(() =>
  import('./LinenLifecycleDesk').then((m) => ({ default: m.LinenLifecycleDesk })),
);
const DirectAttributionWarRoom = lazy(() =>
  import('./DirectAttributionWarRoom').then((m) => ({ default: m.DirectAttributionWarRoom })),
);
const ReviewReputationStudio = lazy(() =>
  import('./ReviewReputationStudio').then((m) => ({ default: m.ReviewReputationStudio })),
);
const ReviewActionDesk = lazy(() =>
  import('./ReviewActionDesk').then((m) => ({ default: m.ReviewActionDesk })),
);
const PortfolioForecastStudio = lazy(() =>
  import('./PortfolioForecastStudio').then((m) => ({ default: m.PortfolioForecastStudio })),
);
const YearOverYearPaceDesk = lazy(() =>
  import('./YearOverYearPaceDesk').then((m) => ({ default: m.YearOverYearPaceDesk })),
);
const BookingPacingDesk = lazy(() =>
  import('./BookingPacingDesk').then((m) => ({ default: m.BookingPacingDesk })),
);
const ConversionFunnelStudio = lazy(() =>
  import('./ConversionFunnelStudio').then((m) => ({ default: m.ConversionFunnelStudio })),
);
const GuestReplyStudio = lazy(() =>
  import('./GuestReplyStudio').then((m) => ({ default: m.GuestReplyStudio })),
);
const GuestCadenceDesk = lazy(() =>
  import('./GuestCadenceDesk').then((m) => ({ default: m.GuestCadenceDesk })),
);
const RepeatGuestCrmDesk = lazy(() =>
  import('./RepeatGuestCrmDesk').then((m) => ({ default: m.RepeatGuestCrmDesk })),
);
const DeviceHealthWatchDesk = lazy(() =>
  import('./DeviceHealthWatchDesk').then((m) => ({ default: m.DeviceHealthWatchDesk })),
);
const QuietStewardDesk = lazy(() =>
  import('./QuietStewardDesk').then((m) => ({ default: m.QuietStewardDesk })),
);
const ShutoffVaultDesk = lazy(() =>
  import('./ShutoffVaultDesk').then((m) => ({ default: m.ShutoffVaultDesk })),
);
const LostFoundDesk = lazy(() =>
  import('./LostFoundDesk').then((m) => ({ default: m.LostFoundDesk })),
);
const PartnerReferralsDesk = lazy(() =>
  import('./PartnerReferralsDesk').then((m) => ({ default: m.PartnerReferralsDesk })),
);
const OrphanNightsDesk = lazy(() =>
  import('./OrphanNightsDesk').then((m) => ({ default: m.OrphanNightsDesk })),
);
const TrashCurbsideDesk = lazy(() =>
  import('./TrashCurbsideDesk').then((m) => ({ default: m.TrashCurbsideDesk })),
);
const DeepCleanScheduleDesk = lazy(() =>
  import('./DeepCleanScheduleDesk').then((m) => ({ default: m.DeepCleanScheduleDesk })),
);
const KeyCustodyDesk = lazy(() =>
  import('./KeyCustodyDesk').then((m) => ({ default: m.KeyCustodyDesk })),
);
const AgreementClausesDesk = lazy(() =>
  import('./AgreementClausesDesk').then((m) => ({ default: m.AgreementClausesDesk })),
);
const PestWildlifeDesk = lazy(() =>
  import('./PestWildlifeDesk').then((m) => ({ default: m.PestWildlifeDesk })),
);
const GroundsCareDesk = lazy(() =>
  import('./GroundsCareDesk').then((m) => ({ default: m.GroundsCareDesk })),
);
const SpaServiceLogDesk = lazy(() =>
  import('./SpaServiceLogDesk').then((m) => ({ default: m.SpaServiceLogDesk })),
);
const PlumbingSepticDesk = lazy(() =>
  import('./PlumbingSepticDesk').then((m) => ({ default: m.PlumbingSepticDesk })),
);
const SafetyAuditDesk = lazy(() =>
  import('./SafetyAuditDesk').then((m) => ({ default: m.SafetyAuditDesk })),
);
const AvNetworkDesk = lazy(() =>
  import('./AvNetworkDesk').then((m) => ({ default: m.AvNetworkDesk })),
);
const PersonalUseNightsDesk = lazy(() =>
  import('./PersonalUseNightsDesk').then((m) => ({ default: m.PersonalUseNightsDesk })),
);
const InteriorAssetsDesk = lazy(() =>
  import('./InteriorAssetsDesk').then((m) => ({ default: m.InteriorAssetsDesk })),
);
const UtilityContactsDesk = lazy(() =>
  import('./UtilityContactsDesk').then((m) => ({ default: m.UtilityContactsDesk })),
);
const HvacFireplaceDesk = lazy(() =>
  import('./HvacFireplaceDesk').then((m) => ({ default: m.HvacFireplaceDesk })),
);
const EvParkingDesk = lazy(() =>
  import('./EvParkingDesk').then((m) => ({ default: m.EvParkingDesk })),
);
const ExteriorEnvelopeDesk = lazy(() =>
  import('./ExteriorEnvelopeDesk').then((m) => ({ default: m.ExteriorEnvelopeDesk })),
);
const KitchenReadinessDesk = lazy(() =>
  import('./KitchenReadinessDesk').then((m) => ({ default: m.KitchenReadinessDesk })),
);
const RecreationGearDesk = lazy(() =>
  import('./RecreationGearDesk').then((m) => ({ default: m.RecreationGearDesk })),
);
const SeasonalStorageDesk = lazy(() =>
  import('./SeasonalStorageDesk').then((m) => ({ default: m.SeasonalStorageDesk })),
);
const LaundrySystemsDesk = lazy(() =>
  import('./LaundrySystemsDesk').then((m) => ({ default: m.LaundrySystemsDesk })),
);
const WelcomeStagingDesk = lazy(() =>
  import('./WelcomeStagingDesk').then((m) => ({ default: m.WelcomeStagingDesk })),
);
const TrtFilingDesk = lazy(() =>
  import('./TrtFilingDesk').then((m) => ({ default: m.TrtFilingDesk })),
);
const PetPolicyDesk = lazy(() =>
  import('./PetPolicyDesk').then((m) => ({ default: m.PetPolicyDesk })),
);
const OutageContinuityDesk = lazy(() =>
  import('./OutageContinuityDesk').then((m) => ({ default: m.OutageContinuityDesk })),
);
const SleepComfortDesk = lazy(() =>
  import('./SleepComfortDesk').then((m) => ({ default: m.SleepComfortDesk })),
);
const FamilyAccessibilityDesk = lazy(() =>
  import('./FamilyAccessibilityDesk').then((m) => ({ default: m.FamilyAccessibilityDesk })),
);
const GuestRequestsDesk = lazy(() =>
  import('./GuestRequestsDesk').then((m) => ({ default: m.GuestRequestsDesk })),
);
const InRoomSignageDesk = lazy(() =>
  import('./InRoomSignageDesk').then((m) => ({ default: m.InRoomSignageDesk })),
);
const GrillFuelDesk = lazy(() =>
  import('./GrillFuelDesk').then((m) => ({ default: m.GrillFuelDesk })),
);
const CheckoutAuditDesk = lazy(() =>
  import('./CheckoutAuditDesk').then((m) => ({ default: m.CheckoutAuditDesk })),
);
const NeighborRelationsDesk = lazy(() =>
  import('./NeighborRelationsDesk').then((m) => ({ default: m.NeighborRelationsDesk })),
);
const ExteriorLightingDesk = lazy(() =>
  import('./ExteriorLightingDesk').then((m) => ({ default: m.ExteriorLightingDesk })),
);
const BathAmenitiesDesk = lazy(() =>
  import('./BathAmenitiesDesk').then((m) => ({ default: m.BathAmenitiesDesk })),
);
const WindowShadesDesk = lazy(() =>
  import('./WindowShadesDesk').then((m) => ({ default: m.WindowShadesDesk })),
);
const PatioCoversDesk = lazy(() =>
  import('./PatioCoversDesk').then((m) => ({ default: m.PatioCoversDesk })),
);
const CoffeeWaterDesk = lazy(() =>
  import('./CoffeeWaterDesk').then((m) => ({ default: m.CoffeeWaterDesk })),
);
const MudroomEntryDesk = lazy(() =>
  import('./MudroomEntryDesk').then((m) => ({ default: m.MudroomEntryDesk })),
);
const InsuranceVaultDesk = lazy(() =>
  import('./InsuranceVaultDesk').then((m) => ({ default: m.InsuranceVaultDesk })),
);
const DemandCalendarDesk = lazy(() =>
  import('./DemandCalendarDesk').then((m) => ({ default: m.DemandCalendarDesk })),
);
const PromoCampaignDesk = lazy(() =>
  import('./PromoCampaignDesk').then((m) => ({ default: m.PromoCampaignDesk })),
);
const RiverModularDesk = lazy(() =>
  import('./RiverModularDesk').then((m) => ({ default: m.RiverModularDesk })),
);
const ScheduleEChecklistDesk = lazy(() =>
  import('./ScheduleEChecklistDesk').then((m) => ({ default: m.ScheduleEChecklistDesk })),
);
const RecurringBillsDesk = lazy(() =>
  import('./RecurringBillsDesk').then((m) => ({ default: m.RecurringBillsDesk })),
);
const VendorDispatchDesk = lazy(() =>
  import('./VendorDispatchDesk').then((m) => ({ default: m.VendorDispatchDesk })),
);
const CalendarParityDesk = lazy(() =>
  import('./CalendarParityDesk').then((m) => ({ default: m.CalendarParityDesk })),
);
const ComplianceVaultDesk = lazy(() =>
  import('./ComplianceVaultDesk').then((m) => ({ default: m.ComplianceVaultDesk })),
);
const AssetWarrantyVault = lazy(() =>
  import('./AssetWarrantyVault').then((m) => ({ default: m.AssetWarrantyVault })),
);
const CapExReserveDesk = lazy(() =>
  import('./CapExReserveDesk').then((m) => ({ default: m.CapExReserveDesk })),
);
const HousekeepingDispatchDesk = lazy(() =>
  import('./HousekeepingDispatchDesk').then((m) => ({ default: m.HousekeepingDispatchDesk })),
);
const AccessReadinessDesk = lazy(() =>
  import('./AccessReadinessDesk').then((m) => ({ default: m.AccessReadinessDesk })),
);
const RateGuardrailsDesk = lazy(() =>
  import('./RateGuardrailsDesk').then((m) => ({ default: m.RateGuardrailsDesk })),
);
const ListingQualityDesk = lazy(() =>
  import('./ListingQualityDesk').then((m) => ({ default: m.ListingQualityDesk })),
);
const PhotoRefreshDesk = lazy(() =>
  import('./PhotoRefreshDesk').then((m) => ({ default: m.PhotoRefreshDesk })),
);
import { usePreferenceTimes } from '../hooks/useArrivalWindows';
import { agentBrief } from '../lib/agent-brief';
import { AGENT_ROSTER } from '../lib/agents';
import { PLATFORM_AGENTS } from '../lib/platform/back-office';
import { PlatformPanel } from './PlatformPanel';
import { AgentPlaybooks } from './AgentPlaybooks';
import { GuideDesk } from './GuideDesk';
import { loadDateBlocks, loadQuoteCalendar } from '../lib/booked-nights';
import { loadCleanFixes, loadHouseFixes } from '../lib/clean-notes';
import { loadCompChoices } from '../lib/market/comps';
import { denverToday } from '../lib/market/dates';
import { loadMarketOverview } from '../lib/market/overview-client';
import type { MarketBoard } from '../lib/market/types';
import type { RateWeekCalendar } from '../lib/rate-week';
import { loadShadowLog, saveShadowLog, shadowClock } from '../lib/market/shadow-log';
import { loadShadowCalendar, shadowDayDigest, withToday } from '../lib/shadow-day-record';
import type { ClosedSpan } from '../lib/owner-ahead';

const AGENT_NAME = {
  amanda: 'Amanda',
  'co-host': 'Co-host',
  nora: 'Nora',
  muse: 'Muse',
  build: 'Build',
} as const;

/**
 * Desks that stay reachable when master control is off.
 * Each one follows its own public flag. MasterCommandCenter is not required.
 */
function GovernedDesks({ flags }: { flags: Record<string, boolean> | null }) {
  return (
    <>
      {publicFlagOn(flags, 'unified-smart-home') && (
        <div data-bot="governed-desk-unified-smart-home">
          <SmartHomeDesk />
        </div>
      )}
      {publicFlagOn(flags, 'nora-butler-purchasing') && (
        <div data-bot="governed-desk-nora-butler-purchasing">
          <ConciergeBudgetDesk />
        </div>
      )}
      {publicFlagOn(flags, 'agent-communication-loop') && (
        <div data-bot="governed-desk-agent-communication-loop">
          <AgentMeshDesk />
        </div>
      )}
      {publicFlagOn(flags, 'universal-connector-hub') && (
        <div data-bot="governed-desk-universal-connector-hub">
          <IntegrationsHub />
        </div>
      )}
      {publicFlagOn(flags, 'marketing-genius-9-skills') && (
        <div data-bot="governed-desk-marketing-genius-9-skills">
          <MarketingSkillsConsole />
        </div>
      )}
      {publicFlagOn(flags, 'autonomous-marketing-engine') && (
        <div data-bot="governed-desk-autonomous-marketing-engine">
          <MarketingGeniusDesk />
        </div>
      )}
    </>
  );
}

export function AgentsHub({
  reservations,
  calendar,
  booksPaused = false,
  hideLindon = false,
  viewer,
}: {
  reservations: Reservation[];
  calendar: 'loading' | 'live' | 'off';
  booksPaused?: boolean;
  hideLindon?: boolean;
  viewer: FeatureBoardViewer;
}) {
  const [open, setOpen] = useState<SharedWorkItem[]>([]);
  const [done, setDone] = useState<SharedWorkItem[]>([]);
  const [ownerStudio, setOwnerStudio] = useState<'maintenance' | 'energy' | 'devices' | 'shutoffs' | 'trash' | 'pest' | 'grounds' | 'spa_log' | 'plumbing_septic' | 'safety_audit' | 'av_network' | 'personal_use' | 'interior_assets' | 'utility_contacts' | 'hvac_fireplace' | 'ev_parking' | 'envelope' | 'kitchen_ready' | 'rec_gear' | 'seasonal_vault' | 'laundry_care' | 'welcome_staging' | 'trt_filing' | 'pet_policy' | 'outage_continuity' | 'sleep_comfort' | 'family_access' | 'guest_requests' | 'inroom_signage' | 'grill_fuel' | 'checkout_audit' | 'neighbor_relations' | 'exterior_lighting' | 'bath_amenities' | 'window_shades' | 'patio_covers' | 'coffee_water' | 'mudroom_entry' | 'incidents' | 'quiet_steward' | 'damage' | 'lost_found' | 'turnover' | 'restock' | 'linens' | 'deep_clean' | 'housekeeping' | 'access' | 'keys' | 'vendors' | 'referrals' | 'calendar' | 'guardrails' | 'compliance' | 'insurance' | 'clauses' | 'warranties' | 'capex' | 'listing_audit' | 'photo_refresh' | 'modular' | 'attribution' | 'demand' | 'orphan_nights' | 'campaigns' | 'funnel' | 'yoy_pace' | 'pacing' | 'forecast' | 'bills' | 'reviews' | 'review_actions' | 'replies' | 'cadence' | 'repeat_crm' | 'schedule_e' | 'binder'>('maintenance');
  const [workState, setWorkState] = useState<'loading' | 'live' | 'off'>('loading');
  const [compChoices] = useState(loadCompChoices);
  const [fixes] = useState(loadCleanFixes);
  const [houseFixes] = useState(loadHouseFixes);
  const [closed, setClosed] = useState<ClosedSpan[]>([]);
  const [blocksReady, setBlocksReady] = useState<boolean | null>(null);
  const [rateCalendar, setRateCalendar] = useState<RateWeekCalendar | null>(null);
  const preferenceTimes = usePreferenceTimes();
  const arrivalWindows = preferenceTimes?.arrival ?? null;
  const departureWindows = preferenceTimes?.departure ?? null;
  const today = denverToday();
  /**
   * Save today as a shadow day from this page too.
   *
   * The brief was reporting "Shadow day N of 7" while only the market page ever saved one, so a host
   * who read the brief every day still never finished the week and the rate push stayed closed with
   * no explanation of what to do. Opening the brief is the daily habit, so it has to count.
   */
  const [shadowSaved, setShadowSaved] = useState<number | null>(null);
  /**
   * The durable count and dates, read on load.
   *
   * `shadowSaved` only holds a number after this tab records a day, and the fallback was `loadShadowLog()` — browser storage. So
   * a host opening the brief on a second device, or after clearing site data, read "0 of 7" while the server held real days. The
   * server count is the one that decides whether a rate may move, so it is the one the brief shows from the first paint.
   *
   * The **dates** matter as much as the count: "has the server got today?" is a different question from "has it got seven days",
   * and my first version conflated them — it treated a successful read as "today is saved", which would skip saving today.
   */
  const [serverShadow, setServerShadow] = useState<{ days: number; dates: string[] } | null>(null);
  useEffect(() => {
    let cancel = false;
    void api
      .getShadowDays()
      .then((result) => {
        if (cancel || !result?.clock) return;
        setServerShadow({ days: result.clock.days, dates: result.clock.dates ?? [] });
      })
      .catch(() => {
        // A failed read leaves the local count; it must not present an unread server clock as zero days.
      });
    return () => {
      cancel = true;
    };
  }, []);
  useEffect(() => {
    if (calendar !== 'live' || booksPaused || blocksReady !== true) return;
    let cancel = false;
    // The reservations come from this page's own props, not another fetch: a second read of the same
    // key on one page load is what exhausted the daily KV limit.
    void loadShadowCalendar()
      .then(async (inputs) => {
        if (cancel || !inputs) return;
        /*
         * Only fetch the real boards when this visit could actually save a day. `withToday` keeps one record per date, so a
         * second visit on the same day wrote nothing — and each board costs three KV reads (comp set, all snapshots, approved
         * rates). This page is the daily habit, so those reads would repeat on every visit for no gain, on a store that has
         * already hit Cloudflare's daily KV limit once.
         *
         * The local log alone was wrong about this on a fresh browser: it looked unsaved, so a host on a second device paid nine
         * reads on every visit. The server count closes that — if the server already holds a day dated today, nothing can be
         * saved and there is nothing to fetch.
         */
        const localSaved = loadShadowLog().some((day) => day.date === today && day.digest);
        const alreadySaved = localSaved || Boolean(serverShadow?.dates.includes(today));
        const boards: Partial<Record<'river' | 'ranch' | 'lindon', MarketBoard>> = {};
        if (!alreadySaved) {
          const loaded = await Promise.all(
            (['river', 'ranch', 'lindon'] as const).map(async (id) => [id, await loadMarketOverview(id)] as const),
          );
          for (const [id, board] of loaded) {
            if (board) boards[id] = board;
          }
        }
        const record = shadowDayDigest({
          asOf: today,
          calendarLive: true,
          taken: inputs.taken,
          closed: inputs.closed,
          paused: { river: false, ranch: false, lindon: false },
          stays: reservations,
          paceLive: reservations.length > 0,
          preferenceTimes,
          compChoices,
          boards,
        });
        if (record.state !== 'ready') return;
        const next = withToday(loadShadowLog(), today, record.digest);
        saveShadowLog(next);
        setShadowSaved(shadowClock(next, today).days);
        void api.saveShadowDay({ date: today, digest: record.digest }).catch(() => {
          // The local log still counts on this tab; the server clock is the durable copy.
        });
      })
      .catch(() => {
        // A brief that cannot record a shadow day is still a useful brief.
      });
    return () => {
      cancel = true;
    };
  }, [calendar, booksPaused, blocksReady, today, preferenceTimes, compChoices, reservations]);
  const brief = useMemo(
    () =>
      agentBrief({
        asOf: today,
        stays: reservations,
        shadowDays: shadowSaved ?? serverShadow?.days ?? shadowClock(loadShadowLog(), today).days,
        openJobs: workState === 'live' ? open.length : 0,
        calendarReady: calendar === 'live' && !booksPaused,
        booksPaused,
        fixes,
        houseFixes,
        closed,
        blocksReady,
        arrivalWindows,
        departureWindows,
        hiddenComps: {
          river: compChoices.river.excluded,
          ranch: compChoices.ranch.excluded,
          lindon: compChoices.lindon.excluded,
        },
        pinnedComps: {
          river: compChoices.river.pinned,
          ranch: compChoices.ranch.pinned,
          lindon: compChoices.lindon.pinned,
        },
        rateCalendar,
      }),
    /*
     * `shadowSaved` belongs here. The brief reads it to say "Shadow day N of 7", but it was missing
     * from this list, so the memo never recomputed when the day was recorded: the save succeeded (the
     * server held 2026-11-08) and the page still said "Shadow day 0 of 7". A host reading that concludes
     * the day did not save, presses again, and the week never appears to advance.
     */
    [today, reservations, workState, open.length, calendar, booksPaused, fixes, houseFixes, closed, blocksReady, arrivalWindows, departureWindows, compChoices, rateCalendar, shadowSaved],
  );

  useEffect(() => {
    let cancel = false;
    loadQuoteCalendar()
      .then((rows) => {
        if (!cancel) setRateCalendar(rows ? { taken: rows.nights, closed: rows.closed } : null);
      })
      .catch(() => {
        if (!cancel) setRateCalendar(null);
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    let cancel = false;
    loadDateBlocks()
      .then((blocks) => {
        if (cancel) return;
        if (!blocks) {
          setBlocksReady(false);
          return;
        }
        setClosed(blocks);
        setBlocksReady(true);
      })
      .catch(() => {
        if (!cancel) setBlocksReady(false);
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    let cancel = false;
    api
      .getSharedWork()
      .then((board) => {
        if (cancel) return;
        setOpen(board.open ?? []);
        setDone(board.done ?? []);
        setWorkState('live');
      })
      .catch(() => {
        if (!cancel) setWorkState('off');
      });
    return () => {
      cancel = true;
    };
  }, []);

  const site = useSiteControl();
  const [boardPublic, setBoardPublic] = useState<ConfirmedPublic | null>(null);
  useEffect(() => {
    const onFlags = (event: Event) => {
      const detail = (event as CustomEvent<ConfirmedPublic>).detail;
      if (!detail || !Number.isInteger(detail.version) || !detail.liveFlags || typeof detail.liveFlags !== 'object') return;
      setBoardPublic(detail);
    };
    window.addEventListener(FEATURE_FLAGS_EVENT, onFlags);
    return () => window.removeEventListener(FEATURE_FLAGS_EVENT, onFlags);
  }, []);
  const publicFlags = choosePublicFlags(site, boardPublic);
  const masterControlOn = publicFlagOn(publicFlags, 'master-control-side-1');
  const showFeatureBoard = canOpenFeatureBoard(viewer);

  return (
    <section className="space-y-6" data-bot="agents-hub">
      <div>
        <p className="uml-kicker">Agents</p>
        <h2 className="font-display text-5xl">Who is working</h2>
        <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
          Five agents already run. Tonightâ€™s brief is read from the calendar, the preference cards, and the shadow run. It does not claim a job, send a text, or change the books.
        </p>
      </div>
      <div className="uml-panel rounded-3xl p-6" data-bot="agent-toggles">
        <p className="uml-kicker">The agent roster</p>
        <ul className="mt-3 space-y-2 text-sm">
          {PLATFORM_AGENTS.map((agent) => (
            <li key={agent.id} data-bot={`agent-switch-${agent.id}`} data-on={agent.defaultOn ? 'yes' : 'no'}>
              <span className="text-[var(--uml-gold)]">{agent.name}.</span> {agent.scope}
              {agent.risky ? ' Off until you turn it on.' : ''} This list is the roster; the switches that do something are in the
              Platform panel below.
            </li>
          ))}
        </ul>
      </div>
      {/*
        The panel. These routes existed and nothing read them; the switches were a rendered list with no store behind them. Both are
        wired here, and each card says whether it could not be read rather than showing a zero.
      */}
      <PlatformPanel />
      <AgentPlaybooks
        reservations={reservations}
        closed={closed}
        blocksReady={blocksReady}
        booksPaused={booksPaused}
      />
      <div className="uml-panel rounded-3xl p-6" data-bot="agent-brief" data-blocks={closed.length}>
        <p className="uml-kicker">Tonight</p>
        <ul className="mt-4 space-y-3 text-sm">
          {brief.map((line, index) => (
            <li key={`${line.agent}-${index}`} data-bot="agent-brief-line">
              <span className="text-[var(--uml-gold)]">{AGENT_NAME[line.agent]}.</span> {line.text}
            </li>
          ))}
        </ul>
      </div>
      <GuideDesk
        host
        hidden={{
          river: compChoices.river.excluded,
          ranch: compChoices.ranch.excluded,
          lindon: compChoices.lindon.excluded,
        }}
        pinned={{
          river: compChoices.river.pinned,
          ranch: compChoices.ranch.pinned,
          lindon: compChoices.lindon.pinned,
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {AGENT_ROSTER.map((agent) => (
          <article key={agent.id} className="uml-panel rounded-3xl p-6" data-bot={`agent-${agent.id}`}>
            <p className="uml-kicker">{agent.role}</p>
            <h3 className="font-display text-4xl">{agent.name}</h3>
            <p className="mt-2 text-sm text-[var(--uml-muted)]">{agent.summary}</p>
            {agent.opens && (
              <button
                type="button"
                className="uml-gold-btn mt-4 rounded-full px-4 py-2 text-xs uppercase tracking-[0.16em]"
                data-bot={`agent-open-${agent.id}`}
                onClick={() => window.dispatchEvent(new CustomEvent(agent.opens!))}
              >
                Open {agent.name}
              </button>
            )}
          </article>
        ))}
      </div>
      <div className="uml-panel rounded-3xl p-6" data-bot="agent-work">
        <p className="uml-kicker">Shared desk</p>
        {workState === 'loading' && <p className="mt-3 text-sm text-[var(--uml-muted)]">Loading the job listâ€¦</p>}
        {workState === 'off' && (
          <p className="mt-3 text-sm text-[var(--uml-muted)]">The job list is not available from this server.</p>
        )}
        {workState === 'live' && open.length === 0 && done.length === 0 && (
          <p className="mt-3 text-sm text-[var(--uml-muted)]">No shared jobs yet.</p>
        )}
        {workState === 'live' && (open.length > 0 || done.length > 0) && (
          <ul className="mt-3 space-y-2 text-sm">
            {open.map((item) => (
              <li key={item.key}>
                {item.stale
                  ? `${item.ownerName} claimed ${item.title} ${item.atDenver} and did not finish.`
                  : `${item.ownerName} has ${item.title} since ${item.atDenver}.`}
              </li>
            ))}
            {done.slice(0, 8).map((item) => (
              <li key={item.key} className="text-[var(--uml-muted)]">
                {item.ownerName} finished {item.title} {item.atDenver}.
              </li>
            ))}
          </ul>
        )}
      </div>
      {showFeatureBoard && (
        <Suspense
          fallback={
            <p className="text-sm text-[var(--uml-muted)]" data-bot="feature-board-pending" role="status">
              Pending
            </p>
          }
        >
          <OwnerFeatureBoard />
        </Suspense>
      )}
      {/*
        Full Side 1 shell only when the public site says master-control-side-1 is on.
        featuresOnly is not passed. While that flag is off, GovernedDesks still mounts
        each other workspace from its own public flag.
      */}
      {masterControlOn ? (
        <Suspense fallback={null}>
          <div data-bot="master-command-slot" data-feature="master-control-side-1">
            <MasterCommandCenter
              slots={{
                SmartHomeDesk,
                ConciergeBudgetDesk,
                AgentMeshDesk,
                IntegrationsHub,
                MarketingSkillsConsole,
                MarketingGeniusDesk,
              }}
            />
          </div>
        </Suspense>
      ) : (
        <Suspense fallback={null}>
          <GovernedDesks flags={publicFlags} />
        </Suspense>
      )}
      <div className="space-y-4" data-bot="owner-ops-studios">
        <div className="flex flex-wrap items-center gap-2">
          <span className="uml-kicker mr-2">Owner studios</span>
          {(
            [
              ['maintenance', 'Seasonal Maintenance & Plow'],
              ['energy', 'HVAC & Freeze-Guard Schedule'],
              ['devices', 'Locks, Spa & Router Watch'],
              ['shutoffs', 'Utility Shutoffs & Breakers'],
              ['trash', 'Trash, Recycling & Wildlife Bins'],
              ['pest', 'Pest & Wildlife Perimeter'],
              ['grounds', 'Yard, Irrigation & Snow Care'],
              ['spa_log', 'Hot Tub & Sauna Water Log'],
              ['plumbing_septic', 'Septic, Plumbing & Water Heaters'],
              ['safety_audit', 'Smoke/CO, Extinguishers & First Aid'],
              ['av_network', 'Streaming TV, Guest Wi-Fi & AV'],
              ['personal_use', 'Personal-Use Nights (§280A)'],
              ['interior_assets', 'Mattresses, Furniture & Hardware'],
              ['utility_contacts', 'Utility & Municipal Portals'],
              ['hvac_fireplace', 'HVAC, Chimneys & Air Filters'],
              ['ev_parking', 'EV Chargers, Garage & Parking'],
              ['envelope', 'Roof, Gutters & Exterior Envelope'],
              ['kitchen_ready', 'Kitchen Appliances & Cookware'],
              ['rec_gear', 'Game Room & Amenity Gear'],
              ['seasonal_vault', 'Seasonal Storage & Holiday Vault'],
              ['laundry_care', 'Laundry, Washer/Dryer & Lint Vent'],
              ['welcome_staging', 'Welcome Gifts & Arrival Staging'],
              ['trt_filing', 'TRT Tax & License Calendar'],
              ['pet_policy', 'Pet-Stay Screening & Turnover'],
              ['outage_continuity', 'Outage, Power & Freeze-Pipe Continuity'],
              ['sleep_comfort', 'Mattresses, Pillows & Sleep Quality'],
              ['family_access', 'Baby Gear, Mobility & Accessibility Audit'],
              ['guest_requests', 'Pre-Arrival Requests & Special Occasions'],
              ['inroom_signage', 'QR Cards, Wi-Fi & In-Room Signage Refresh'],
              ['grill_fuel', 'BBQ Grill, Propane & Fire-Restriction Readiness'],
              ['checkout_audit', 'Check-Out Walkthrough & Clean-Departure Sign-Off'],
              ['neighbor_relations', 'Neighborhood Relations & Courtesy Stewardship'],
              ['exterior_lighting', 'Exterior Lighting & Night Arrivals'],
              ['bath_amenities', 'Bath Amenities & Dispensers'],
              ['window_shades', 'Window Shades, Screens & Sliding Doors'],
              ['patio_covers', 'Patio Furniture & Weather Covers'],
              ['coffee_water', 'Coffee, Ice & Water Filtration'],
              ['mudroom_entry', 'Mudroom & Entryway Readiness'],
              ['incidents', 'Weather & Incident Playbooks'],
              ['quiet_steward', 'Quiet Hours & Neighbor Desk'],
              ['damage', 'Damage & Resolution Evidence'],
              ['lost_found', 'Lost & Found Return Log'],
              ['turnover', 'Turnover & Maintenance Vault'],
              ['restock', 'Par-Stock & Restock Orders'],
              ['linens', 'Linen & Spa-Towel Triple-Par'],
              ['deep_clean', 'Deep Clean & Textile Refresh'],
              ['housekeeping', '30-Day Housekeeping Dispatch'],
              ['access', '14-Day Arrival & Lock Readiness'],
              ['keys', 'Physical Keys & Remote Custody'],
              ['vendors', 'Vendor Dispatch Roster'],
              ['referrals', 'Local Concierge & Outfitter Directory'],
              ['calendar', 'Calendar Overlap & Tight Turns'],
              ['guardrails', 'Rate Floors & Holiday Minimums'],
              ['compliance', 'Permits, Insurance & Safety'],
              ['insurance', 'Insurance & Vendor COI Vault'],
              ['clauses', 'Rental Agreement & Event Addenda'],
              ['warranties', 'Appliances, Spa & Warranties'],
              ['capex', 'CapEx & Refresh Reserves'],
              ['listing_audit', 'Storefront & SEO Audit'],
              ['photo_refresh', 'Seasonal Photo Shotlist'],
              ['modular', 'River Modular Wings'],
              ['attribution', 'Direct vs OTA War Room'],
              ['demand', 'Event Demand & Gap Nights'],
              ['orphan_nights', 'Gap-Night & Min-Stay Recovery'],
              ['campaigns', 'Seasonal Direct Campaigns'],
              ['funnel', 'Direct Conversion Funnel'],
              ['yoy_pace', 'YoY Occupancy & Revenue Pace'],
              ['pacing', 'Lead-Time, LOS & Arrival Pacing'],
              ['forecast', '12-Month Cash-Flow Forecast'],
              ['bills', 'Utilities, Taxes & Recurring Bills'],
              ['reviews', 'Review & Reputation Studio'],
              ['review_actions', 'Feedback & Upgrade Tracker'],
              ['replies', 'Guest Inquiry Quick Replies'],
              ['cadence', '5-Stage Guest Cadence'],
              ['repeat_crm', 'Repeat-Guest & Reunion CRM'],
              ['schedule_e', 'Schedule E & CPA Prep'],
              ['binder', 'Printable Welcome Binder & QR'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setOwnerStudio(id)}
              data-bot={`owner-studio-${id}`}
              className={`rounded-full px-3.5 py-1.5 text-xs tracking-[0.12em] uppercase transition ${
                ownerStudio === id
                  ? 'uml-gold-btn'
                  : 'border border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <Suspense fallback={null}>
          {ownerStudio === 'maintenance' && <SeasonalMaintenanceDesk hideLindon={hideLindon} />}
          {ownerStudio === 'energy' && (
            <EnergyScheduleDesk reservations={reservations} hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'devices' && (
            <DeviceHealthWatchDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'shutoffs' && (
            <ShutoffVaultDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'trash' && (
            <TrashCurbsideDesk reservations={reservations} hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'pest' && (
            <PestWildlifeDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'grounds' && (
            <GroundsCareDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'spa_log' && (
            <SpaServiceLogDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'plumbing_septic' && (
            <PlumbingSepticDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'safety_audit' && (
            <SafetyAuditDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'av_network' && (
            <AvNetworkDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'personal_use' && (
            <PersonalUseNightsDesk
              reservations={reservations}
              hideLindon={hideLindon}
              todayIso={today}
            />
          )}
          {ownerStudio === 'interior_assets' && (
            <InteriorAssetsDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'utility_contacts' && (
            <UtilityContactsDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'hvac_fireplace' && (
            <HvacFireplaceDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'ev_parking' && (
            <EvParkingDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'envelope' && (
            <ExteriorEnvelopeDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'kitchen_ready' && (
            <KitchenReadinessDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'rec_gear' && (
            <RecreationGearDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'seasonal_vault' && (
            <SeasonalStorageDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'laundry_care' && (
            <LaundrySystemsDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'welcome_staging' && (
            <WelcomeStagingDesk
              reservations={reservations}
              hideLindon={hideLindon}
              todayIso={today}
            />
          )}
          {ownerStudio === 'trt_filing' && (
            <TrtFilingDesk
              reservations={reservations}
              hideLindon={hideLindon}
              todayIso={today}
            />
          )}
          {ownerStudio === 'pet_policy' && (
            <PetPolicyDesk
              reservations={reservations}
              hideLindon={hideLindon}
              todayIso={today}
            />
          )}
          {ownerStudio === 'outage_continuity' && (
            <OutageContinuityDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'sleep_comfort' && (
            <SleepComfortDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'family_access' && (
            <FamilyAccessibilityDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'guest_requests' && (
            <GuestRequestsDesk
              reservations={reservations}
              hideLindon={hideLindon}
              todayIso={today}
            />
          )}
          {ownerStudio === 'inroom_signage' && (
            <InRoomSignageDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'grill_fuel' && (
            <GrillFuelDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'checkout_audit' && (
            <CheckoutAuditDesk
              reservations={reservations}
              hideLindon={hideLindon}
              todayIso={today}
            />
          )}
          {ownerStudio === 'neighbor_relations' && (
            <NeighborRelationsDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'exterior_lighting' && (
            <ExteriorLightingDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'bath_amenities' && (
            <BathAmenitiesDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'window_shades' && (
            <WindowShadesDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'patio_covers' && (
            <PatioCoversDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'coffee_water' && (
            <CoffeeWaterDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'mudroom_entry' && (
            <MudroomEntryDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'incidents' && <IncidentPlaybookDesk hideLindon={hideLindon} />}
          {ownerStudio === 'quiet_steward' && (
            <QuietStewardDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'damage' && <DamageEvidenceDesk hideLindon={hideLindon} todayIso={today} />}
          {ownerStudio === 'lost_found' && (
            <LostFoundDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'turnover' && <TurnoverVaultDesk hideLindon={hideLindon} />}
          {ownerStudio === 'restock' && <RestockInventoryDesk hideLindon={hideLindon} />}
          {ownerStudio === 'linens' && (
            <LinenLifecycleDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'deep_clean' && (
            <DeepCleanScheduleDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'housekeeping' && (
            <HousekeepingDispatchDesk reservations={reservations} hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'access' && (
            <AccessReadinessDesk reservations={reservations} hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'keys' && (
            <KeyCustodyDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'vendors' && <VendorDispatchDesk hideLindon={hideLindon} />}
          {ownerStudio === 'referrals' && (
            <PartnerReferralsDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'calendar' && (
            <CalendarParityDesk reservations={reservations} hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'guardrails' && (
            <RateGuardrailsDesk calendar={rateCalendar} hideLindon={hideLindon} />
          )}
          {ownerStudio === 'compliance' && <ComplianceVaultDesk hideLindon={hideLindon} todayIso={today} />}
          {ownerStudio === 'insurance' && (
            <InsuranceVaultDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'clauses' && (
            <AgreementClausesDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'warranties' && <AssetWarrantyVault hideLindon={hideLindon} todayIso={today} />}
          {ownerStudio === 'capex' && <CapExReserveDesk hideLindon={hideLindon} />}
          {ownerStudio === 'listing_audit' && <ListingQualityDesk hideLindon={hideLindon} />}
          {ownerStudio === 'photo_refresh' && (
            <PhotoRefreshDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'modular' && <RiverModularDesk reservations={reservations} todayIso={today} />}
          {ownerStudio === 'attribution' && (
            <DirectAttributionWarRoom reservations={reservations} hideLindon={hideLindon} />
          )}
          {ownerStudio === 'demand' && (
            <DemandCalendarDesk reservations={reservations} hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'orphan_nights' && (
            <OrphanNightsDesk reservations={reservations} hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'campaigns' && <PromoCampaignDesk hideLindon={hideLindon} todayIso={today} />}
          {ownerStudio === 'funnel' && <ConversionFunnelStudio hideLindon={hideLindon} />}
          {ownerStudio === 'yoy_pace' && (
            <YearOverYearPaceDesk reservations={reservations} hideLindon={hideLindon} />
          )}
          {ownerStudio === 'pacing' && (
            <BookingPacingDesk reservations={reservations} hideLindon={hideLindon} />
          )}
          {ownerStudio === 'forecast' && <PortfolioForecastStudio hideLindon={hideLindon} />}
          {ownerStudio === 'bills' && <RecurringBillsDesk hideLindon={hideLindon} todayIso={today} />}
          {ownerStudio === 'reviews' && <ReviewReputationStudio hideLindon={hideLindon} />}
          {ownerStudio === 'review_actions' && (
            <ReviewActionDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'replies' && <GuestReplyStudio hideLindon={hideLindon} />}
          {ownerStudio === 'cadence' && <GuestCadenceDesk hideLindon={hideLindon} />}
          {ownerStudio === 'repeat_crm' && (
            <RepeatGuestCrmDesk hideLindon={hideLindon} todayIso={today} />
          )}
          {ownerStudio === 'schedule_e' && <ScheduleEChecklistDesk hideLindon={hideLindon} />}
          {ownerStudio === 'binder' && <WelcomeBinderStudio />}
        </Suspense>
      </div>
    </section>
  );
}

