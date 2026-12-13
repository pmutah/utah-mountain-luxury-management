/**
 * Owner emergency and severe-weather playbook for the River House, the Ranch House,
 * and the Lindon House.
 *
 * The incident log starts empty. Nothing here is a sample outage, a sample guest,
 * a phone number, or an entry or network credential.
 *
 * Amenity map for this desk:
 * River House — septic, barrel sauna, and EV chargers, plus canyon winter access.
 * Ranch House — hot tub under the pergola. No sauna, no septic, no EV chargers.
 * Lindon House — air conditioning and the water main. No hot tub, no sauna, no septic, no EV chargers.
 *
 * `hideLindon` drops Lindon steps, log rows, counts, exports, and guest drafts.
 * A partner save leaves Lindon rows already in `uml-incident-playbook-v1` as they were.
 */

export const INCIDENT_STORAGE_KEY = 'uml-incident-playbook-v1';
export const PLAYBOOK_VERSION = 1;

export const INCIDENT_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type IncidentHouseId = (typeof INCIDENT_HOUSES)[number];

export const INCIDENT_SCENARIOS = [
  'winter_storm',
  'power_freeze',
  'utility_amenity',
  'access_wifi',
  'wildfire_air',
  'river_runoff',
] as const;
export type IncidentScenarioId = (typeof INCIDENT_SCENARIOS)[number];

export const INCIDENT_SEVERITIES = ['advisory', 'urgent', 'critical'] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];

export const INCIDENT_STATUSES = ['monitoring', 'active', 'resolved'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const HOUSE_LABEL: Record<IncidentHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const SCENARIO_LABEL: Record<IncidentScenarioId, string> = {
  winter_storm: 'Winter storm',
  power_freeze: 'Power and freeze',
  utility_amenity: 'Utility and amenity',
  access_wifi: 'Access and Wi-Fi',
  wildfire_air: 'Wildfire and air',
  river_runoff: 'River runoff',
};

export const SEVERITY_LABEL: Record<IncidentSeverity, string> = {
  advisory: 'Advisory',
  urgent: 'Urgent',
  critical: 'Critical',
};

export const STATUS_LABEL: Record<IncidentStatus, string> = {
  monitoring: 'Monitoring',
  active: 'Active',
  resolved: 'Resolved',
};

export const GUEST_TOPIC: Record<IncidentScenarioId, string> = {
  winter_storm: 'winter weather',
  power_freeze: 'a power and cold watch',
  utility_amenity: 'the house amenities',
  access_wifi: 'the door and the network',
  wildfire_air: 'the air outside',
  river_runoff: 'the spring river',
};

export type IncidentRefusal = 'hidden' | 'house' | 'scenario' | 'severity' | 'status' | 'title' | 'note' | 'missing';

export type IncidentOptions = {
  hideLindon?: boolean;
};

export type IncidentQuery = IncidentOptions & {
  house?: IncidentHouseId | 'all';
  scenario?: IncidentScenarioId | 'all';
  severity?: IncidentSeverity | 'all';
  status?: IncidentStatus | 'all';
};

export type PlaybookStep = {
  id: string;
  house: IncidentHouseId;
  scenario: IncidentScenarioId;
  severity: IncidentSeverity;
  title: string;
  detail: string;
};

export type IncidentNote = {
  id: string;
  at: string;
  text: string;
};

export type IncidentEntry = {
  id: string;
  house: IncidentHouseId;
  scenario: IncidentScenarioId;
  severity: IncidentSeverity;
  status: IncidentStatus;
  title: string;
  openedAt: string;
  updatedAt: string;
  notes: IncidentNote[];
};

export type ChecklistMark = {
  house: IncidentHouseId;
  scenario: IncidentScenarioId;
  stepId: string;
};

export type IncidentLogState = {
  version: typeof PLAYBOOK_VERSION;
  entries: IncidentEntry[];
  checks: ChecklistMark[];
};

export type IncidentDraft = {
  id?: string;
  house: string;
  scenario: string;
  severity: string;
  status?: string;
  title?: string;
  note?: string;
  at?: string;
};

export type IncidentWriteResult =
  | { ok: true; state: IncidentLogState; entry: IncidentEntry }
  | { ok: false; reason: IncidentRefusal; state: IncidentLogState };

export type ChecklistProgress = {
  done: number;
  total: number;
};

export type IncidentCounts = {
  total: number;
  monitoring: number;
  active: number;
  resolved: number;
  advisory: number;
  urgent: number;
  critical: number;
  byHouse: Partial<Record<IncidentHouseId, number>>;
};

export type GuestAlertDraft = {
  ok: true;
  subject: string;
  text: string;
  houses: IncidentHouseId[];
};

export type OwnerDispatchBrief = {
  ok: true;
  text: string;
  houses: IncidentHouseId[];
};

export type DraftFailure = {
  ok: false;
  reason: 'hidden' | 'house' | 'scenario' | 'severity';
};

export type DraftRequest = {
  house: IncidentHouseId | 'all';
  scenario: IncidentScenarioId;
  severity: IncidentSeverity;
  hideLindon?: boolean;
};

type Beat = {
  slug: string;
  title: string;
  detail: string;
};

type HouseScript = {
  guest: Record<IncidentSeverity, string>;
  steps: Record<IncidentSeverity, readonly Beat[]>;
};

const SEVERITY_RANK: Record<IncidentSeverity, number> = {
  advisory: 0,
  urgent: 1,
  critical: 2,
};

const STATUS_RANK: Record<IncidentStatus, number> = {
  active: 0,
  monitoring: 1,
  resolved: 2,
};

const COPY = {
  winter_storm: {
    river: {
      guest: {
        advisory:
          'A winter storm is crossing Provo Canyon. If US-189 asks for traction devices, please use them and give the plows room. We will keep the River House driveway and walk as clear as the storm allows.',
        urgent:
          'If the canyon restricts travel, the calm plan is to wait where you already are until a plow has made a pass. Guests at the house can stay in. We will keep the walk to the door clear.',
        critical:
          'If US-189 is closed, please remain where you are already settled. We will not ask anyone to drive Provo Canyon until that restriction lifts. A longer night at the house is a sound plan.',
      },
      steps: {
        advisory: [
          {
            slug: 'traction',
            title: 'Read the US-189 traction rule before any arrival window',
            detail:
              'Check whether US-189 through Provo Canyon is under a traction rule before you describe when guests should drive. The canyon sets the clock.',
          },
          {
            slug: 'driveway',
            title: 'Put the River House driveway behind the plows',
            detail:
              'Clear the driveway only in turn with the canyon plows. Do not block the lane the plows need to finish US-189.',
          },
        ],
        urgent: [
          {
            slug: 'lane',
            title: 'Hold the canyon lane open',
            detail:
              'Keep vehicles off the plow path on the River House drive and the short connection to the canyon road until the latest pass is finished.',
          },
          {
            slug: 'stay-in',
            title: 'Ask in-house guests to stay on the property',
            detail:
              'If US-189 is restricted, message guests already at the River House to remain on the property. Clear the walk to the door after the plow has passed.',
          },
        ],
        critical: [
          {
            slug: 'closure',
            title: 'Treat a US-189 closure as a stay-in-place night',
            detail:
              'Do not send anyone up or down Provo Canyon while US-189 is closed. Cancel the idea of a fresh arrival until the restriction lifts.',
          },
          {
            slug: 'heat',
            title: 'Confirm the house can hold a quiet night',
            detail:
              'Confirm the River House still has heat and that the driveway will be opened only after plows resume. Let the night run long without a new drive.',
          },
        ],
      },
    },
    ranch: {
      guest: {
        advisory:
          'Snow at the Ranch House is a driveway and walk matter. We clear the wide drive before you need the door. Canyon rules on US-189 are for the canyon road, not for this street.',
        urgent:
          'If the walk is still being cleared, please wait for a note from us before you carry bags to the door. There is no hurry, and the house will be the same when the path is open.',
        critical:
          'If local streets are closed, please stay at the Ranch House until they are open again. We will not suggest a drive toward Provo Canyon.',
      },
      steps: {
        advisory: [
          {
            slug: 'drive',
            title: 'Clear the wide driveway before arrival',
            detail:
              'Valley snow is a Ranch House driveway task. Open the wide drive and the path from parking to the door before guests need it.',
          },
          {
            slug: 'canyon-separate',
            title: 'Keep canyon traction rules off this street',
            detail:
              'US-189 traction rules belong to Provo Canyon. Do not describe the Ranch House street as if it were the canyon highway.',
          },
        ],
        urgent: [
          {
            slug: 'walk',
            title: 'Finish the walk from parking to the door',
            detail:
              'After the drive is open, clear the walk to the entry. Give late arrivals a later window if that walk is still slick.',
          },
          {
            slug: 'hold',
            title: 'Hold arrivals while the walk is mid-clear',
            detail: 'Ask guests to wait in the car until the walk is finished. Keep people off a driveway that is still being worked.',
          },
        ],
        critical: [
          {
            slug: 'streets',
            title: 'Pause travel when valley streets are closed',
            detail:
              'If a no-travel advisory covers the valley, ask guests already at the Ranch House to remain indoors and delay departures until streets are plowed.',
          },
          {
            slug: 'no-canyon',
            title: 'Do not route anyone toward the canyon',
            detail: 'A valley closure is not solved by driving to Provo Canyon. Keep the Ranch House plan on this property.',
          },
        ],
      },
    },
    lindon: {
      guest: {
        advisory:
          'A light valley snow means we clear the porch and the short walk at the Lindon House. You do not need a canyon plan for this stay.',
        urgent:
          'If we are still clearing the porch, wait for a short note before you come to the door. The rest of the stay is unchanged.',
        critical:
          'Please remain at the Lindon House if travel is restricted. The canyon is not the way through a valley closure.',
      },
      steps: {
        advisory: [
          {
            slug: 'porch',
            title: 'Clear the porch and the short walk',
            detail:
              'Winter work at the Lindon House is the covered porch and the short walk to the street. This house is in the valley.',
          },
          {
            slug: 'no-highway',
            title: 'Leave US-189 out of this stay',
            detail: 'Do not plan a Lindon House arrival around Provo Canyon or US-189. The street out front is the whole winter path.',
          },
        ],
        urgent: [
          {
            slug: 'recheck',
            title: 'Recheck the porch after the latest snow',
            detail: 'Walk the Lindon House porch and the short path again after each band of snow. Hold the door only while it is slick.',
          },
          {
            slug: 'wait',
            title: 'Ask arrivals to wait while the porch is slick',
            detail: 'A short wait at the curb is kinder than a slick step. Send them to the door when the porch is passable.',
          },
        ],
        critical: [
          {
            slug: 'indoors',
            title: 'Keep the night indoors',
            detail: 'On a no-travel night, the Lindon House stay simply continues inside. Delay departures until the valley streets are open.',
          },
          {
            slug: 'off-canyon',
            title: 'Keep this household off the canyon',
            detail: 'Do not send Lindon House guests onto US-189 or up Provo Canyon to get around a valley closure.',
          },
        ],
      },
    },
  },
  power_freeze: {
    river: {
      guest: {
        advisory:
          'Canyon nights run cold at the River House. We keep the interior steady. Please close doors behind you and leave the barrel sauna and the EV chargers as you find them.',
        urgent:
          'If the lights go out, leave the barrel sauna off and leave the EV chargers unused. If we ask for a thin stream at one faucet, that is the whole extra task, and it protects the septic line from a hard freeze.',
        critical:
          'If the house will not hold heat through the canyon night, we will agree a quieter plan with you and stay in touch until you are settled. Please leave the barrel sauna and the EV chargers off.',
      },
      steps: {
        advisory: [
          {
            slug: 'setpoint',
            title: 'Hold a steady canyon-night set point',
            detail:
              'Provo Canyon nights cool the River House quickly. Keep a steady interior set point and see that exterior doors actually latch.',
          },
          {
            slug: 'idle',
            title: 'Leave the barrel sauna and EV chargers idle',
            detail:
              'On a freeze watch, the barrel sauna stays off unless a guest is using it, and the EV chargers stay idle if power is flickering.',
          },
        ],
        urgent: [
          {
            slug: 'drip',
            title: 'Open cabinets and set a pencil drip',
            detail:
              'If power drops, open sink cabinets on exterior walls and set a pencil drip at an interior faucet. Ease water use so the septic line is not pushed while it is cold.',
          },
          {
            slug: 'shut-amenities',
            title: 'Shut the barrel sauna and the EV chargers',
            detail:
              'Turn the barrel sauna off. Leave every EV charger idle. Do not use them to test whether the outage has ended.',
          },
        ],
        critical: [
          {
            slug: 'night',
            title: 'Decide a valley night if heat will not hold',
            detail:
              'If the outage will last through the canyon night and the rooms keep cooling, agree a calm next step with the guests. Do not send them onto a closed US-189.',
          },
          {
            slug: 'stay-off',
            title: 'Keep the barrel sauna and EV chargers off',
            detail:
              'Leave the barrel sauna off and the EV chargers off until power has been steady and the septic fixtures behave normally.',
          },
        ],
      },
    },
    ranch: {
      guest: {
        advisory:
          'Before a cold night we seat the hot tub cover under the pergola. You can leave the hot tub as you find it.',
        urgent:
          'If the power stays out, we may ask for a thin stream at one faucet. Please leave the hot tub cover in place.',
        critical:
          'If the rooms keep cooling, we will agree the next step with you. Please leave the hot tub covered and unused until we say otherwise.',
      },
      steps: {
        advisory: [
          {
            slug: 'cover',
            title: 'Seat the hot tub cover',
            detail:
              'Confirm the hot tub cover under the pergola is seated and the equipment door is closed before a freeze night.',
          },
          {
            slug: 'no-drain',
            title: 'Do not drain the hot tub for a short cold snap',
            detail: 'A short cold snap is a cover-and-watch. Do not drain the hot tub ahead of it.',
          },
        ],
        urgent: [
          {
            slug: 'drip',
            title: 'Drip an interior faucet if power stays out',
            detail: 'Open sink cabinets on exterior walls and set a pencil drip if the Ranch House power stays out.',
          },
          {
            slug: 'cover-stays',
            title: 'Keep the hot tub cover on',
            detail: 'Leave the hot tub covered during the outage. Do not drain it in order to hurry the cold.',
          },
        ],
        critical: [
          {
            slug: 'overnight',
            title: 'Keep the hot tub closed if heat falls overnight',
            detail:
              'If the Ranch House is cooling through the night, keep the hot tub covered and closed and agree with guests whether they should wait for power.',
          },
          {
            slug: 'dark',
            title: 'Do not service the hot tub in the dark',
            detail: 'Leave the equipment door closed. Log the time the cover was confirmed and wait for daylight or steady power.',
          },
        ],
      },
    },
    lindon: {
      guest: {
        advisory:
          'Cold nights at the Lindon House are an indoor evening. The air conditioning stays off, and you do not need to touch the water main.',
        urgent:
          'If we write you about a thin stream at one faucet, that is only to keep the pipes comfortable. Please pause extra laundry until the power is steady.',
        critical:
          'If water shows up where it should not, please stop using sinks and stay on a dry floor. We will look after the water main and write again when fixtures are ready.',
      },
      steps: {
        advisory: [
          {
            slug: 'main',
            title: 'Find the water main before a freeze night',
            detail: 'Confirm you know where the Lindon House water main shutoff is before a hard freeze. Leave it open while pipes are sound.',
          },
          {
            slug: 'ac-off',
            title: 'Leave air conditioning off',
            detail: 'Air conditioning has no job on a winter freeze night. Leave it off and keep the interior set for heat.',
          },
        ],
        urgent: [
          {
            slug: 'drip',
            title: 'Drip a faucet while power is out',
            detail: 'Open sink cabinets and set a pencil drip while the power is out and the pipes are still intact.',
          },
          {
            slug: 'burst',
            title: 'Close the water main if a pipe fails',
            detail: 'If a pipe fails, close the Lindon House water main and stop fixture use. Log the time you closed it.',
          },
        ],
        critical: [
          {
            slug: 'dry-floor',
            title: 'Keep the household on a dry floor',
            detail: 'If water is where it should not be, stop all fixtures and keep people on the dry level of the Lindon House.',
          },
          {
            slug: 'confirm-main',
            title: 'Leave the water main closed until you understand the leak',
            detail: 'Do not reopen the water main to test a leak. Leave air conditioning off and log both as you left them.',
          },
        ],
      },
    },
  },
  utility_amenity: {
    river: {
      guest: {
        advisory:
          'The River House uses a septic system, so only toilet paper goes in the toilets. The barrel sauna is available when it is already running calmly. The EV chargers are for ordinary use when they look normal.',
        urgent:
          'If a drain is slow, please pause laundry and long showers. If the barrel sauna or an EV charger seems off, leave it unused and tell us. We will take it from there.',
        critical:
          'Please pause sinks, showers, and laundry until we write that the fixtures are ready. Leave the barrel sauna and the EV chargers off. We will stay with this until it is quiet again.',
      },
      steps: {
        advisory: [
          {
            slug: 'septic-use',
            title: 'Keep the septic on toilet paper only',
            detail:
              'The River House is on septic. Only toilet paper belongs in the toilets. Say that plainly to arriving guests before the first evening.',
          },
          {
            slug: 'sauna-cool',
            title: 'Let the barrel sauna cool before any service',
            detail:
              'The barrel sauna should be cool before anyone services it, and it stays off when it is unattended. EV chargers stay in ordinary use only while they look normal.',
          },
        ],
        urgent: [
          {
            slug: 'slow-drains',
            title: 'Pause water if drains slow',
            detail: 'If drains slow, pause laundry and long showers and log the time. Do not add chemicals to the septic system.',
          },
          {
            slug: 'isolate',
            title: 'Isolate a faulted barrel sauna or EV charger',
            detail:
              'If the barrel sauna faults, switch it off and keep guests out. If an EV charger faults, take that pedestal out of use. Leave the other EV chargers only if they are clearly unaffected.',
          },
        ],
        critical: [
          {
            slug: 'backup',
            title: 'Stop water use if the septic backs up',
            detail:
              'If the septic shows a backup at the fixtures, stop water use. Do not add chemicals. Keep guests off the affected baths until fixtures are normal.',
          },
          {
            slug: 'amenities-off',
            title: 'Leave the barrel sauna and EV chargers idle',
            detail:
              'Keep the barrel sauna off and the EV chargers idle until the fault is logged and the fixtures behave. Do not restart them as a test.',
          },
        ],
      },
    },
    ranch: {
      guest: {
        advisory:
          'The hot tub under the pergola is ready when the cover is off and the water looks clear. Please seat the cover again when you are done.',
        urgent:
          'If the hot tub looks cloudy or sounds louder than usual, please leave the cover on and let us know. The hot tub can rest for the remainder of the stay.',
        critical:
          'Please leave the hot tub covered and unused until we confirm it is ready. The rest of the house is unchanged.',
      },
      steps: {
        advisory: [
          {
            slug: 'cover',
            title: 'Seat the hot tub cover between soaks',
            detail: 'The hot tub under the pergola should have its cover seated whenever it is not in use.',
          },
          {
            slug: 'posted',
            title: 'Point guests to the tub notes already in the house',
            detail: 'Guests follow the posted hot tub notes already in the house. Do not invent a new rule in the incident log.',
          },
        ],
        urgent: [
          {
            slug: 'close',
            title: 'Close the hot tub if it looks or sounds wrong',
            detail:
              'If the hot tub water is cloudy or the equipment is louder than a normal cycle, close the tub for the rest of the stay and seat the cover.',
          },
          {
            slug: 'tell',
            title: 'Tell guests the hot tub is resting',
            detail: 'Say the hot tub is resting. Do not promise an hour when it will reopen.',
          },
        ],
        critical: [
          {
            slug: 'offline',
            title: 'Leave the hot tub offline until you have seen it',
            detail: 'Do not restart a hot tub that tripped, leaked, or ran without a cover.',
          },
          {
            slug: 'equipment',
            title: 'Keep guests out of the equipment area',
            detail: 'Close the equipment door and log the time you closed the hot tub. Daylight is soon enough for a closer look.',
          },
        ],
      },
    },
    lindon: {
      guest: {
        advisory:
          'On a warm afternoon the air conditioning should hold a steady cool. The water main stays in its normal position. If a room feels far from that cool, tell us and we will look at it.',
        urgent:
          'If the air conditioning pauses, close the sunny blinds and leave interior doors open. If we ask you to stop using sinks, that is only until the water main is confirmed.',
        critical:
          'Please leave the fixtures unused and stay on a dry floor until we write again. We are looking after the water main and the air conditioning. The rest of the plan can wait.',
      },
      steps: {
        advisory: [
          {
            slug: 'ac-hold',
            title: 'Confirm air conditioning before a warm afternoon',
            detail:
              'Confirm the Lindon House air conditioning is holding a steady set point and that supply vents are open before the warm part of the day.',
          },
          {
            slug: 'main-open',
            title: 'Leave the water main open unless a leak appears',
            detail: 'The water main stays open while pressure is normal. Find the shutoff now so a later leak does not become a search.',
          },
        ],
        urgent: [
          {
            slug: 'share-cool',
            title: 'Share the cooler rooms if air conditioning stops',
            detail:
              'If the air conditioning stops, close the blinds on the sunny side and keep interior doors open so the cooler rooms can help the rest of the house.',
          },
          {
            slug: 'pressure',
            title: 'Close the water main if pressure falls or a leak shows',
            detail: 'If water pressure falls or a leak shows, close the water main and stop fixture use. Log the time.',
          },
        ],
        critical: [
          {
            slug: 'main-closed',
            title: 'Keep the water main closed until the leak is understood',
            detail: 'Leave the water main closed while a leak is unexplained. Do not reopen it as a test.',
          },
          {
            slug: 'ac-reset',
            title: 'Do not reset air conditioning over and over',
            detail:
              'Note how you left the air conditioning and stop cycling it. Keep the household on a dry floor until both the main and the cooling are understood.',
          },
        ],
      },
    },
  },
  access_wifi: {
    river: {
      guest: {
        advisory:
          'If the Wi-Fi does not join on the first try, the card in the River House is the only place that holds the network detail. You do not need us to send it. If the door app is slow, wait at the entry. Canyon service can lag.',
        urgent:
          'If the smart lock does not open from the app, please wait at the entry. Someone will meet you. Please do not ask us to send entry details in a message.',
        critical:
          'If both the door and the Wi-Fi are quiet, please wait where you are comfortable nearby and we will meet you. Connectivity can return after you are inside.',
      },
      steps: {
        advisory: [
          {
            slug: 'card',
            title: 'Leave the network detail on the in-house card',
            detail:
              'If a guest cannot join Wi-Fi, the detail stays on the card in the River House. Do not copy it into this desk, a guest note, or a vendor brief.',
          },
          {
            slug: 'canyon-cell',
            title: 'Plan for thin canyon cell service',
            detail:
              'Cell service in Provo Canyon can be thin, so a smart lock message may arrive late. Greet the delay as a timing issue, not a new credential.',
          },
        ],
        urgent: [
          {
            slug: 'meet',
            title: 'Meet the guest if the smart lock does not open',
            detail:
              'If the smart lock will not open from the app, do not send entry details by message. Meet the guest or use the backup path you already keep offline.',
          },
          {
            slug: 'wifi-waits',
            title: 'Let Wi-Fi wait until the door is settled',
            detail: 'A network miss is second. Get the greeting right at the River House door before you look at equipment.',
          },
        ],
        critical: [
          {
            slug: 'in-person',
            title: 'Send a person who already has access',
            detail:
              'If both the smart lock and the Wi-Fi are down and a guest is outside, send a person who already has access. Do not invent entry details in the log.',
          },
          {
            slug: 'split',
            title: 'Treat the lock and the network as separate faults',
            detail:
              'Log the smart lock and the Wi-Fi as two lines. Restoring one does not mean the other is ready, and neither line may carry a credential.',
          },
        ],
      },
    },
    ranch: {
      guest: {
        advisory:
          'If the Wi-Fi is slow to join, use the card in the Ranch House. We will not send network details in a message.',
        urgent:
          'If the door app fails, please wait at the front door. We will meet you there. The yard is not a separate entry.',
        critical:
          'We will get you inside first. The Wi-Fi can wait until the door is settled. Please stay by the front door until we arrive.',
      },
      steps: {
        advisory: [
          {
            slug: 'card',
            title: 'Keep the network detail on the card',
            detail: 'The Ranch House network detail stays on the card in the house. Do not copy it into the desk.',
          },
          {
            slug: 'front',
            title: 'Treat the front door as the only entry in this playbook',
            detail: 'The pergola and the yard are not a second entry plan. Guests wait at the front door.',
          },
        ],
        urgent: [
          {
            slug: 'meet',
            title: 'Meet at the front door if the lock app fails',
            detail: 'If the smart lock does not open, meet the guest at the Ranch House front door. Do not send entry details.',
          },
          {
            slug: 'offline-path',
            title: 'Use the backup path you already keep offline',
            detail: 'The backup path stays offline. It does not get typed into a guest message or this log.',
          },
        ],
        critical: [
          {
            slug: 'inside-first',
            title: 'Get the guest inside before chasing the network',
            detail: 'Use a path you already hold offline. Only then look at the Ranch House network equipment.',
          },
          {
            slug: 'no-notes',
            title: 'Keep credentials out of the incident note',
            detail: 'Write what failed and when. Do not write the secret that opens the door or the network.',
          },
        ],
      },
    },
    lindon: {
      guest: {
        advisory:
          'If Wi-Fi does not join, the card inside the Lindon House has what you need. We will not send it in a message.',
        urgent: 'Please wait at the front door if the app does not open it. We will meet you. There is nothing you need to type.',
        critical:
          'We will bring you in first. The network can be looked at after you are inside. Please wait at the front door.',
      },
      steps: {
        advisory: [
          {
            slug: 'card',
            title: 'Leave the network detail on the in-house card',
            detail: 'The Lindon House network detail stays on the card. A smart lock miss is handled at the front door, not in a message.',
          },
          {
            slug: 'front',
            title: 'Name the front door as the meeting place',
            detail: 'Tell guests to wait at the Lindon House front door. Do not describe a side path as a coded entry.',
          },
        ],
        urgent: [
          {
            slug: 'meet',
            title: 'Meet at the front door',
            detail: 'If the smart lock fails, meet the guest using the backup path you keep offline. Do not place entry details in the log.',
          },
          {
            slug: 'nothing-to-type',
            title: 'Tell the guest there is nothing to type',
            detail: 'The guest does not receive a number, a word, or a network detail by message. The meeting is the whole fix.',
          },
        ],
        critical: [
          {
            slug: 'inside-first',
            title: 'Get the household in, then look at the network',
            detail: 'An outside guest is the first task. Wi-Fi at the Lindon House is second.',
          },
          {
            slug: 'three-places',
            title: 'Keep secrets out of the note, the draft, and the brief',
            detail: 'Do not store credentials in the incident note, the guest draft, or a vendor brief. Log the failure only.',
          },
        ],
      },
    },
  },
  wildfire_air: {
    river: {
      guest: {
        advisory:
          'If the canyon air looks smoky, or a red-flag advisory is up, please keep the River House windows closed and leave the fire pit cold. Indoor time is the right plan today.',
        urgent:
          'Please keep windows closed and save the riverbank and the canyon trail for a clearer hour. We will tell you when the air is kinder.',
        critical:
          'If local officials direct travel for Vivian Park or US-189, please follow that direction and write us when everyone is settled. We will not suggest a side road. Stay together.',
      },
      steps: {
        advisory: [
          {
            slug: 'windows',
            title: 'Close the house on a red-flag or smoke advisory',
            detail:
              'If a red-flag or smoke advisory covers Provo Canyon, close the River House windows and leave the fire pit cold.',
          },
          {
            slug: 'indoors',
            title: 'Move the day indoors',
            detail: 'Tell guests that indoor hours are the plan. The riverbank can wait without becoming a dare.',
          },
        ],
        urgent: [
          {
            slug: 'recirculate',
            title: 'Recirculate only if that mode exists',
            detail: 'Use recirculate on the heating and cooling if that mode exists. If it does not, leave the system as it is and keep windows closed.',
          },
          {
            slug: 'bank',
            title: 'Postpone the riverbank and the canyon trail',
            detail: 'Smoke on the riverbank is not a scenic hour. Postpone trail time until the advisory eases.',
          },
        ],
        critical: [
          {
            slug: 'official',
            title: 'Follow official direction for Vivian Park and US-189',
            detail:
              'If officials direct travel for Vivian Park or US-189, follow that direction only. Do not invent a back road down Provo Canyon.',
          },
          {
            slug: 'count',
            title: 'Account for every guest before anyone leaves',
            detail: 'Count the party before a car moves. Write down who left with whom, and nothing else that belongs in a lock or a network.',
          },
        ],
      },
    },
    ranch: {
      guest: {
        advisory:
          'If the air looks hazy, please close the windows and leave the fire pit cold. The canyon is not a better place to stand in the smoke.',
        urgent: 'The kindest plan is an indoor afternoon. The yard and the pergola will keep until the air is easier.',
        critical:
          'If officials direct you to travel, follow that note and write us when you are settled together. Please do not head for the canyon.',
      },
      steps: {
        advisory: [
          {
            slug: 'windows',
            title: 'Close windows when valley smoke drifts in',
            detail:
              'Smoke can sit in the valley while the headline advisory is about the canyon. Close the Ranch House windows and leave the fire pit cold.',
          },
          {
            slug: 'no-drive',
            title: 'Do not drive into the canyon for clearer air',
            detail: 'Provo Canyon is not a refuge from valley smoke. Keep the Ranch House group on this property.',
          },
        ],
        urgent: [
          {
            slug: 'indoors',
            title: 'Keep the group indoors',
            detail: 'Postpone yard time until the air clears. The pergola can wait.',
          },
          {
            slug: 'no-stage',
            title: 'Do not stage a drive toward the canyon',
            detail: 'A hazy afternoon is not a reason to caravan toward US-189. The indoor plan is the whole plan.',
          },
        ],
        critical: [
          {
            slug: 'official',
            title: 'Follow valley direction',
            detail: 'If officials direct travel where the Ranch House sits, follow that direction. Do not improvise a canyon shortcut.',
          },
          {
            slug: 'closed-road',
            title: 'Leave a closed US-189 alone',
            detail: 'Do not send the group onto a closed canyon road. Write who is together and where they settled.',
          },
        ],
      },
    },
    lindon: {
      guest: {
        advisory:
          'If smoke reaches the neighborhood, please close the windows at the Lindon House and leave the grill cold. You do not need a canyon trip today.',
        urgent: 'An indoor day is the right shape. Please keep windows closed. We will write when the air is gentler.',
        critical:
          'If officials direct travel, follow it and write us when you are settled. Please stay together and skip the canyon.',
      },
      steps: {
        advisory: [
          {
            slug: 'windows',
            title: 'Close the house if smoke reaches the valley',
            detail: 'The Lindon House is a valley house. Close windows if smoke is present and leave the grill cold.',
          },
          {
            slug: 'no-canyon',
            title: 'Do not answer a red-flag advisory with a canyon drive',
            detail: 'A canyon red-flag advisory is not a reason to drive up Provo Canyon from this house.',
          },
        ],
        urgent: [
          {
            slug: 'indoors',
            title: 'Keep the family indoors',
            detail: 'Postpone balcony and yard time. Indoor hours are the amenity for the day.',
          },
          {
            slug: 'recirculate',
            title: 'Recirculate air conditioning only when inside air is better',
            detail:
              'Set air conditioning to recirculate only if that mode exists and the air inside is better than the air outside. Otherwise leave it off and keep windows closed.',
          },
        ],
        critical: [
          {
            slug: 'official',
            title: 'Follow city or county direction',
            detail: 'If officials direct travel for this neighborhood, follow it. Do not invent a route.',
          },
          {
            slug: 'no-escape',
            title: 'Do not use the canyon as a smoke escape',
            detail: 'Do not send the Lindon House household up the canyon or onto US-189 to get out of the smoke.',
          },
        ],
      },
    },
  },
  river_runoff: {
    river: {
      guest: {
        advisory:
          'The Provo River at Vivian Park runs high and cold in spring. Please stay on the bank and the paved trail. Wading is not part of the stay.',
        urgent:
          'If the water is high against the bank, please stay off the river frontage and use the house and the upper path. We will move chairs back from the edge.',
        critical:
          'If water reaches the grounds, please use the upper floor and follow any official road direction. Do not drive through water on US-189. Write us when everyone is upstairs.',
      },
      steps: {
        advisory: [
          {
            slug: 'bank',
            title: 'Keep guests on the bank and the paved trail',
            detail:
              'Spring flow on the Provo River at Vivian Park runs high and cold. The stay includes the bank and the paved trail only.',
          },
          {
            slug: 'no-wade',
            title: 'Take wading off the stay',
            detail: 'Say plainly that wading is not part of the stay. Cold high water is not a photo stop.',
          },
        ],
        urgent: [
          {
            slug: 'frontage',
            title: 'Pull the group off the river frontage',
            detail: 'If water is at the bank or the trail is closed, keep guests off the River House river frontage.',
          },
          {
            slug: 'chairs',
            title: 'Move patio chairs back from the edge',
            detail: 'Shift chairs and small tables away from the water before guests rearrange them themselves.',
          },
        ],
        critical: [
          {
            slug: 'upper',
            title: 'Use the upper floor if water reaches the grounds',
            detail: 'Move guests to the upper floor of the lodge. Count them there before anyone talks about the cars.',
          },
          {
            slug: 'highway',
            title: 'Do not cross a flooded stretch of US-189',
            detail: 'Follow any official canyon road direction. Do not drive through water on US-189.',
          },
        ],
      },
    },
    ranch: {
      guest: {
        advisory:
          'The Ranch House is not on the Provo River. The yard is your outdoor plan. High spring water is a canyon story, not a change to this stay.',
        urgent:
          'If you were hoping to see the river, today is a day to stay at the house. The Provo River is running high, and the yard is the better outing.',
        critical:
          'Please keep the day at the Ranch House if the canyon road or trail is closed. You are not missing a safe view of the water.',
      },
      steps: {
        advisory: [
          {
            slug: 'not-river',
            title: 'Say that this house is not on the river',
            detail:
              'The Ranch House is not on the Provo River. The yard and the pergola are the outdoor plan. Spring high water is a canyon concern.',
          },
          {
            slug: 'yard',
            title: 'Keep the outdoor plan in the yard',
            detail: 'Do not restage the yard as river frontage. Guests already have a yard, a pergola, and a hot tub cover to respect.',
          },
        ],
        urgent: [
          {
            slug: 'decline',
            title: 'Decline a runoff sightseeing trip',
            detail: 'If guests ask to see the runoff, tell them the Provo River is high and this stay stays at the Ranch House.',
          },
          {
            slug: 'no-caravan',
            title: 'Do not caravan to Vivian Park',
            detail: 'Do not lead or follow a line of cars to the river. The canyon trail is not an errand from this house today.',
          },
        ],
        critical: [
          {
            slug: 'unchanged',
            title: 'Leave the house plan unchanged if the canyon closes',
            detail: 'If US-189 or the canyon trail closes for high water, the Ranch House plan does not change.',
          },
          {
            slug: 'no-bank',
            title: 'Do not send guests to the riverbank',
            detail: 'There is no safe extra view to offer. Keep the group on the property.',
          },
        ],
      },
    },
    lindon: {
      guest: {
        advisory:
          'The Lindon House is not on the Provo River. Your balcony and yard time can stay as they are. High water in the canyon does not change this stay.',
        urgent:
          'The kinder plan is to stay here while the Provo River is high. Enjoy the house rather than going looking for the water.',
        critical:
          'If you hear that the canyon road is closed, there is nothing you need to do. Please stay off flooded roads and keep the day at the house.',
      },
      steps: {
        advisory: [
          {
            slug: 'not-river',
            title: 'Leave this stay off the river plan',
            detail: 'The Lindon House is not on the Provo River. Balcony and yard time can continue.',
          },
          {
            slug: 'no-change',
            title: 'Do not change the stay because the canyon is high',
            detail: 'Canyon runoff is not a reason to rewrite a valley day. Say that once, calmly.',
          },
        ],
        urgent: [
          {
            slug: 'decline',
            title: 'Decline a runoff sightseeing trip',
            detail: 'If guests want to drive to the river, recommend they stay at the Lindon House while the Provo River is high.',
          },
          {
            slug: 'no-route',
            title: 'Do not draw a route to Vivian Park',
            detail: 'Do not sketch a drive to the river. The recommendation is to remain here.',
          },
        ],
        critical: [
          {
            slug: 'no-errand',
            title: 'Ignore canyon road tricks',
            detail: 'A closure on US-189 for high water does not create an errand for the Lindon House.',
          },
          {
            slug: 'flooded',
            title: 'Keep the household off flooded roads',
            detail: 'Whatever the canyon is doing, flooded pavement is not a detour. The day stays at the house.',
          },
        ],
      },
    },
  },
} as const satisfies Record<IncidentScenarioId, Record<IncidentHouseId, HouseScript>>;

const PLAYBOOK_STEPS: readonly PlaybookStep[] = INCIDENT_SCENARIOS.flatMap((scenario) =>
  INCIDENT_HOUSES.flatMap((house) =>
    INCIDENT_SEVERITIES.flatMap((severity) =>
      COPY[scenario][house].steps[severity].map((beat) => ({
        id: `${house}-${scenario}-${severity}-${beat.slug}`,
        house,
        scenario,
        severity,
        title: beat.title,
        detail: beat.detail,
      })),
    ),
  ),
);

const STEP_BY_ID = new Map(PLAYBOOK_STEPS.map((step) => [step.id, step]));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isIncidentHouse(value: string): value is IncidentHouseId {
  return (INCIDENT_HOUSES as readonly string[]).includes(value);
}

export function isIncidentScenario(value: string): value is IncidentScenarioId {
  return (INCIDENT_SCENARIOS as readonly string[]).includes(value);
}

export function isIncidentSeverity(value: string): value is IncidentSeverity {
  return (INCIDENT_SEVERITIES as readonly string[]).includes(value);
}

export function isIncidentStatus(value: string): value is IncidentStatus {
  return (INCIDENT_STATUSES as readonly string[]).includes(value);
}

export function visibleIncidentHouses(hideLindon?: boolean): IncidentHouseId[] {
  return hideLindon === true ? ['river', 'ranch'] : [...INCIDENT_HOUSES];
}

export function amenityFocus(house: IncidentHouseId, opts?: IncidentOptions): string {
  if (opts?.hideLindon === true && house === 'lindon') return '';
  if (house === 'river') return 'Septic, barrel sauna, and EV chargers';
  if (house === 'ranch') return 'Hot tub under the pergola';
  return 'Air conditioning and the water main';
}

export function incidentDeskLead(hideLindon?: boolean): string {
  const names = visibleIncidentHouses(hideLindon).map((house) => HOUSE_LABEL[house]);
  if (names.length === 1) return `A quiet desk for ${names[0]}. The log starts empty.`;
  if (names.length === 2) return `A quiet desk for ${names[0]} and ${names[1]}. The log starts empty.`;
  return `A quiet desk for ${names[0]}, ${names[1]}, and ${names[2]}. The log starts empty.`;
}

export function refusalMessage(reason: IncidentRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'That house is not on this desk.';
    case 'house':
      return 'Choose a house.';
    case 'scenario':
      return 'Choose a scenario.';
    case 'severity':
      return 'Choose advisory, urgent, or critical.';
    case 'status':
      return 'Choose monitoring, active, or resolved.';
    case 'title':
      return 'Give the incident a short title.';
    case 'note':
      return 'Write a note that still says something after private details are removed.';
    case 'missing':
      return 'That incident is not on this desk.';
    default:
      return 'Check that entry and try again.';
  }
}

export function emptyIncidentLog(): IncidentLogState {
  return { version: PLAYBOOK_VERSION, entries: [], checks: [] };
}

export function allPlaybookSteps(): readonly PlaybookStep[] {
  return PLAYBOOK_STEPS;
}

function levelsThrough(severity: IncidentSeverity): IncidentSeverity[] {
  const cap = SEVERITY_RANK[severity];
  return INCIDENT_SEVERITIES.filter((level) => SEVERITY_RANK[level] <= cap);
}

export function playbookSteps(
  house: IncidentHouseId,
  scenario: IncidentScenarioId,
  severity: IncidentSeverity = 'critical',
  opts?: IncidentOptions,
): PlaybookStep[] {
  if (opts?.hideLindon === true && house === 'lindon') return [];
  if (!isIncidentHouse(house) || !isIncidentScenario(scenario) || !isIncidentSeverity(severity)) return [];
  const allowed = new Set(levelsThrough(severity));
  return PLAYBOOK_STEPS.filter((step) => step.house === house && step.scenario === scenario && allowed.has(step.severity));
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, (_space, mark: string) => mark)
    .replace(/(?:\s*\.){2,}/g, '.')
    .replace(/^(?:[\s.,;:])+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const LEAK_PATTERNS: readonly RegExp[] = [
  /\binstant[\s-]?book(?:ing)?\b/gi,
  /\b(?:wi-?fi|wifi|wireless)\s+pass(?:word|code|phrase)\s*(?:is|was|:|=)?\s*[^\s,.;]+/gi,
  /\b(?:door|gate|entry|lockbox|garage|keypad)\s+codes?\s+\d{3,8}\b/gi,
  /\b(?:door|gate|entry|lockbox|garage|keypad)\s+codes?\s*(?:is|was|:|=)\s*[^\s,.;]+/gi,
  /\bpins?\s*(?:#|is|was|:|=)?\s*\d{3,8}\b/gi,
  /(?:\+?1[-.\s])?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}/g,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b\d[\d,]*(?:\.\d{2})?\s*usd\b/gi,
];

export function scrubIncidentText(text: string): string {
  let current = text;
  for (const pattern of LEAK_PATTERNS) {
    pattern.lastIndex = 0;
    current = current.replace(pattern, ' ');
  }
  return tidy(current);
}

export function containsIncidentLeak(text: string): boolean {
  const probes = [
    /\binstant[\s-]?book(?:ing)?\b/i,
    /\b(?:wi-?fi|wifi|wireless)\s+pass(?:word|code|phrase)\s*(?:is|was|:|=)\s*\S+/i,
    /\b(?:door|gate|entry|lockbox|garage|keypad)\s+codes?\s+\d{3,8}\b/i,
    /\b(?:door|gate|entry|lockbox|garage|keypad)\s+codes?\s*(?:is|was|:|=)\s*\S+/i,
    /\bpins?\s*(?:#|is|was|:|=)?\s*\d{3,8}\b/i,
    /(?:\+?1[-.\s])?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}/,
    /\$\s?\d/,
    /\b\d[\d,]*(?:\.\d{2})?\s*usd\b/i,
  ];
  return probes.some((pattern) => pattern.test(text));
}

function clip(text: string, max: number): string {
  const clean = tidy(text);
  if (clean.length <= max) return clean;
  return clean.slice(0, max).trim();
}

function stamp(at?: string): string {
  if (at && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(at.trim())) return at.trim().slice(0, 40);
  return new Date().toISOString();
}

function safeId(value: string): string {
  const id = value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return id.length >= 3 ? id : '';
}

function cloneNote(note: IncidentNote): IncidentNote {
  return { id: note.id, at: note.at, text: note.text };
}

function cloneEntry(entry: IncidentEntry): IncidentEntry {
  return {
    id: entry.id,
    house: entry.house,
    scenario: entry.scenario,
    severity: entry.severity,
    status: entry.status,
    title: entry.title,
    openedAt: entry.openedAt,
    updatedAt: entry.updatedAt,
    notes: entry.notes.map(cloneNote),
  };
}

function cloneMark(mark: ChecklistMark): ChecklistMark {
  return { house: mark.house, scenario: mark.scenario, stepId: mark.stepId };
}

function sanitizeNote(input: unknown, entryId: string, index: number): IncidentNote | null {
  if (!isRecord(input)) return null;
  const text = scrubIncidentText(typeof input.text === 'string' ? input.text : '');
  if (text.length < 2) return null;
  const at = typeof input.at === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(input.at) ? input.at.slice(0, 40) : '';
  if (!at) return null;
  const rawId = typeof input.id === 'string' ? safeId(input.id) : '';
  const id = rawId || `${entryId}-note-${index + 1}`;
  return { id, at, text: clip(text, 400) };
}

function sanitizeEntry(input: unknown): IncidentEntry | null {
  if (!isRecord(input)) return null;
  if (typeof input.house !== 'string' || !isIncidentHouse(input.house)) return null;
  if (typeof input.scenario !== 'string' || !isIncidentScenario(input.scenario)) return null;
  if (typeof input.severity !== 'string' || !isIncidentSeverity(input.severity)) return null;
  if (typeof input.status !== 'string' || !isIncidentStatus(input.status)) return null;
  if (typeof input.id !== 'string') return null;
  const id = safeId(input.id);
  if (!id) return null;
  const openedAt = typeof input.openedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(input.openedAt) ? input.openedAt.slice(0, 40) : '';
  const updatedAt = typeof input.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(input.updatedAt) ? input.updatedAt.slice(0, 40) : openedAt;
  if (!openedAt || !updatedAt) return null;
  const fallback = `${SCENARIO_LABEL[input.scenario]} at ${HOUSE_LABEL[input.house]}`;
  const title = clip(scrubIncidentText(typeof input.title === 'string' ? input.title : ''), 140) || fallback;
  const notesInput = Array.isArray(input.notes) ? input.notes : [];
  const notes: IncidentNote[] = [];
  const seen = new Set<string>();
  for (const item of notesInput) {
    const note = sanitizeNote(item, id, notes.length);
    if (!note || seen.has(note.id)) continue;
    seen.add(note.id);
    notes.push(note);
    if (notes.length >= 40) break;
  }
  return {
    id,
    house: input.house,
    scenario: input.scenario,
    severity: input.severity,
    status: input.status,
    title,
    openedAt,
    updatedAt,
    notes,
  };
}

function sanitizeMark(input: unknown): ChecklistMark | null {
  if (!isRecord(input) || typeof input.stepId !== 'string') return null;
  const step = STEP_BY_ID.get(input.stepId);
  if (!step) return null;
  if (input.house !== step.house || input.scenario !== step.scenario) return null;
  return { house: step.house, scenario: step.scenario, stepId: step.id };
}

export function sanitizeIncidentLog(input: IncidentLogState | null | undefined): IncidentLogState {
  const entries: IncidentEntry[] = [];
  const seenEntries = new Set<string>();
  const rawEntries = Array.isArray(input?.entries) ? input.entries : [];
  for (const item of rawEntries) {
    const entry = sanitizeEntry(item);
    if (!entry || seenEntries.has(entry.id)) continue;
    seenEntries.add(entry.id);
    entries.push(cloneEntry(entry));
    if (entries.length >= 100) break;
  }
  const checks: ChecklistMark[] = [];
  const seenChecks = new Set<string>();
  const rawChecks = Array.isArray(input?.checks) ? input.checks : [];
  for (const item of rawChecks) {
    const mark = sanitizeMark(item);
    if (!mark || seenChecks.has(mark.stepId)) continue;
    seenChecks.add(mark.stepId);
    checks.push(cloneMark(mark));
  }
  return { version: PLAYBOOK_VERSION, entries, checks };
}

export function projectIncidentLog(state: IncidentLogState, opts?: IncidentOptions): IncidentLogState {
  const clean = sanitizeIncidentLog(state);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: PLAYBOOK_VERSION,
    entries: clean.entries.filter((entry) => entry.house !== 'lindon').map(cloneEntry),
    checks: clean.checks.filter((mark) => mark.house !== 'lindon').map(cloneMark),
  };
}

function mergeLindon(previous: IncidentLogState, incoming: IncidentLogState): IncidentLogState {
  const prior = sanitizeIncidentLog(previous);
  const next = sanitizeIncidentLog(incoming);
  const lindonEntries = prior.entries.filter((entry) => entry.house === 'lindon').map(cloneEntry);
  const shownEntries = next.entries.filter((entry) => entry.house !== 'lindon').map(cloneEntry);
  const lindonChecks = prior.checks.filter((mark) => mark.house === 'lindon').map(cloneMark);
  const shownChecks = next.checks.filter((mark) => mark.house !== 'lindon').map(cloneMark);
  return sanitizeIncidentLog({
    version: PLAYBOOK_VERSION,
    entries: [...shownEntries, ...lindonEntries],
    checks: [...shownChecks, ...lindonChecks],
  });
}

function sortEntries(entries: readonly IncidentEntry[]): IncidentEntry[] {
  return [...entries].sort((a, b) => {
    const status = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (status !== 0) return status;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function filterIncidents(state: IncidentLogState, query: IncidentQuery = {}): IncidentEntry[] {
  const projected = projectIncidentLog(state, query);
  return sortEntries(
    projected.entries.filter((entry) => {
      if (query.house && query.house !== 'all' && entry.house !== query.house) return false;
      if (query.scenario && query.scenario !== 'all' && entry.scenario !== query.scenario) return false;
      if (query.severity && query.severity !== 'all' && entry.severity !== query.severity) return false;
      if (query.status && query.status !== 'all' && entry.status !== query.status) return false;
      return true;
    }),
  ).map(cloneEntry);
}

export function incidentCounts(state: IncidentLogState, query: IncidentQuery = {}): IncidentCounts {
  const entries = filterIncidents(state, query);
  const houses = visibleIncidentHouses(query.hideLindon);
  const byHouse: Partial<Record<IncidentHouseId, number>> = {};
  for (const house of houses) byHouse[house] = entries.filter((entry) => entry.house === house).length;
  return {
    total: entries.length,
    monitoring: entries.filter((entry) => entry.status === 'monitoring').length,
    active: entries.filter((entry) => entry.status === 'active').length,
    resolved: entries.filter((entry) => entry.status === 'resolved').length,
    advisory: entries.filter((entry) => entry.severity === 'advisory').length,
    urgent: entries.filter((entry) => entry.severity === 'urgent').length,
    critical: entries.filter((entry) => entry.severity === 'critical').length,
    byHouse,
  };
}

function housesForDraft(request: DraftRequest): IncidentHouseId[] | DraftFailure {
  if (!isIncidentScenario(request.scenario)) return { ok: false, reason: 'scenario' };
  if (!isIncidentSeverity(request.severity)) return { ok: false, reason: 'severity' };
  if (request.house !== 'all' && !isIncidentHouse(request.house)) return { ok: false, reason: 'house' };
  if (request.hideLindon === true && request.house === 'lindon') return { ok: false, reason: 'hidden' };
  const visible = visibleIncidentHouses(request.hideLindon);
  if (request.house === 'all') return visible;
  if (!visible.includes(request.house)) return { ok: false, reason: 'hidden' };
  return [request.house];
}

function guestParagraph(house: IncidentHouseId, scenario: IncidentScenarioId, severity: IncidentSeverity): string {
  return levelsThrough(severity)
    .map((level) => COPY[scenario][house].guest[level])
    .join('\n\n');
}

export function guestAlertDraft(request: DraftRequest): GuestAlertDraft | DraftFailure {
  const houses = housesForDraft(request);
  if (!Array.isArray(houses)) return houses;
  const subject = `A note for your stay — ${GUEST_TOPIC[request.scenario]}`;
  const blocks = houses.map((house) => `${HOUSE_LABEL[house]}\n\n${guestParagraph(house, request.scenario, request.severity)}`);
  const text = [subject, '', ...blocks.flatMap((block) => [block, '']), 'With care,', 'Utah Mountain Luxury'].join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { ok: true, subject, text, houses };
}

export function ownerDispatchBrief(request: DraftRequest): OwnerDispatchBrief | DraftFailure {
  const houses = housesForDraft(request);
  if (!Array.isArray(houses)) return houses;
  const lines = [
    'Owner dispatch brief',
    `Scenario: ${SCENARIO_LABEL[request.scenario]}`,
    `Severity: ${SEVERITY_LABEL[request.severity]}`,
    '',
  ];
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    if (request.scenario === 'utility_amenity') lines.push(`Amenity focus: ${amenityFocus(house)}`);
    const steps = playbookSteps(house, request.scenario, request.severity, { hideLindon: request.hideLindon });
    steps.forEach((step, index) => {
      lines.push(`${index + 1}. ${step.title}`);
      lines.push(step.detail);
    });
    lines.push('');
  }
  lines.push('Assign the work from your own vendor roster. Leave access details off this page.');
  return { ok: true, text: lines.join('\n').trim(), houses };
}

export function checklistProgress(
  state: IncidentLogState,
  house: IncidentHouseId,
  scenario: IncidentScenarioId,
  severity: IncidentSeverity = 'critical',
  opts?: IncidentOptions,
): ChecklistProgress {
  const steps = playbookSteps(house, scenario, severity, opts);
  const doneIds = new Set(projectIncidentLog(state, opts).checks.map((mark) => mark.stepId));
  return {
    done: steps.filter((step) => doneIds.has(step.id)).length,
    total: steps.length,
  };
}

export function toggleCheck(
  state: IncidentLogState,
  stepId: string,
  opts?: IncidentOptions,
): IncidentLogState {
  const step = STEP_BY_ID.get(stepId);
  const projected = projectIncidentLog(state, opts);
  if (!step || (opts?.hideLindon === true && step.house === 'lindon')) return projected;
  const exists = projected.checks.some((mark) => mark.stepId === step.id);
  const checks = exists
    ? projected.checks.filter((mark) => mark.stepId !== step.id)
    : [...projected.checks, { house: step.house, scenario: step.scenario, stepId: step.id }];
  return projectIncidentLog({ ...projected, checks }, opts);
}

export function resetChecks(
  state: IncidentLogState,
  scope: { house?: IncidentHouseId | 'all'; scenario?: IncidentScenarioId | 'all' } = {},
  opts?: IncidentOptions,
): IncidentLogState {
  const projected = projectIncidentLog(state, opts);
  const house = scope.house ?? 'all';
  const scenario = scope.scenario ?? 'all';
  const checks = projected.checks.filter((mark) => {
    if (house !== 'all' && mark.house !== house) return true;
    if (scenario !== 'all' && mark.scenario !== scenario) return true;
    return false;
  });
  return projectIncidentLog({ ...projected, checks }, opts);
}

function fail(state: IncidentLogState, reason: IncidentRefusal, opts?: IncidentOptions): IncidentWriteResult {
  return { ok: false, reason, state: projectIncidentLog(state, opts) };
}

function mintEntryId(entries: readonly IncidentEntry[], house: IncidentHouseId, scenario: IncidentScenarioId, at: string): string {
  const compact = at.replace(/[^\d]/g, '').slice(0, 14) || 'time';
  const root = safeId(`${house}-${scenario}-${compact}`) || `${house}-event`;
  if (!entries.some((entry) => entry.id === root)) return root;
  let n = 2;
  let next = safeId(`${root}-${n}`) || `${root}-${n}`;
  while (entries.some((entry) => entry.id === next)) {
    n += 1;
    next = safeId(`${root}-${n}`) || `${root}-${n}`;
  }
  return next;
}

export function addIncident(state: IncidentLogState, draft: IncidentDraft, opts?: IncidentOptions): IncidentWriteResult {
  const projected = projectIncidentLog(state, opts);
  if (!isIncidentHouse(draft.house)) return fail(state, 'house', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(state, 'hidden', opts);
  if (!isIncidentScenario(draft.scenario)) return fail(state, 'scenario', opts);
  if (!isIncidentSeverity(draft.severity)) return fail(state, 'severity', opts);
  if (draft.status !== undefined && draft.status !== '' && !isIncidentStatus(draft.status)) return fail(state, 'status', opts);
  const at = stamp(draft.at);
  const fallback = `${SCENARIO_LABEL[draft.scenario]} at ${HOUSE_LABEL[draft.house]}`;
  const title = clip(scrubIncidentText(draft.title ?? ''), 140) || fallback;
  if (title.length < 2) return fail(state, 'title', opts);
  const noteText = draft.note === undefined ? '' : scrubIncidentText(draft.note);
  if (draft.note !== undefined && draft.note.trim() && noteText.length < 2) return fail(state, 'note', opts);
  const requested = draft.id ? safeId(draft.id) : '';
  const id = requested && !projected.entries.some((entry) => entry.id === requested) ? requested : mintEntryId(projected.entries, draft.house, draft.scenario, at);
  const noteId = safeId(`${id}-note-1`) || `${id}-note-1`;
  const notes: IncidentNote[] = noteText.length >= 2 ? [{ id: noteId, at, text: clip(noteText, 400) }] : [];
  const entry: IncidentEntry = {
    id,
    house: draft.house,
    scenario: draft.scenario,
    severity: draft.severity,
    status: draft.status && isIncidentStatus(draft.status) ? draft.status : 'monitoring',
    title,
    openedAt: at,
    updatedAt: at,
    notes,
  };
  const next = projectIncidentLog({ ...projected, entries: [...projected.entries, entry] }, opts);
  const saved = next.entries.find((item) => item.id === id);
  if (!saved) return fail(state, 'title', opts);
  return {
    ok: true,
    entry: cloneEntry(saved),
    state: next,
  };
}

export function updateIncidentStatus(
  state: IncidentLogState,
  id: string,
  status: IncidentStatus,
  opts?: IncidentOptions & { at?: string },
): IncidentWriteResult {
  const projected = projectIncidentLog(state, opts);
  if (!isIncidentStatus(status)) return fail(state, 'status', opts);
  const current = projected.entries.find((entry) => entry.id === id);
  if (!current) return fail(state, 'missing', opts);
  const at = stamp(opts?.at);
  const entry: IncidentEntry = { ...cloneEntry(current), status, updatedAt: at };
  const entries = projected.entries.map((item) => (item.id === id ? entry : item));
  return { ok: true, entry: cloneEntry(entry), state: projectIncidentLog({ ...projected, entries }, opts) };
}

export function addIncidentNote(
  state: IncidentLogState,
  id: string,
  text: string,
  opts?: IncidentOptions & { at?: string },
): IncidentWriteResult {
  const projected = projectIncidentLog(state, opts);
  const current = projected.entries.find((entry) => entry.id === id);
  if (!current) return fail(state, 'missing', opts);
  const clean = clip(scrubIncidentText(text), 400);
  if (clean.length < 2) return fail(state, 'note', opts);
  const at = stamp(opts?.at);
  let noteId = `${current.id}-note-${current.notes.length + 1}`;
  const taken = new Set(current.notes.map((item) => item.id));
  while (taken.has(noteId)) noteId = `${noteId}-x`;
  const note: IncidentNote = { id: noteId, at, text: clean };
  const entry: IncidentEntry = {
    ...cloneEntry(current),
    updatedAt: at,
    notes: [...current.notes.map(cloneNote), note].slice(-40),
  };
  const entries = projected.entries.map((item) => (item.id === id ? entry : item));
  return { ok: true, entry: cloneEntry(entry), state: projectIncidentLog({ ...projected, entries }, opts) };
}

export function removeIncident(state: IncidentLogState, id: string, opts?: IncidentOptions): IncidentWriteResult {
  const projected = projectIncidentLog(state, opts);
  const current = projected.entries.find((entry) => entry.id === id);
  if (!current) return fail(state, 'missing', opts);
  const entries = projected.entries.filter((entry) => entry.id !== id);
  return {
    ok: true,
    entry: cloneEntry(current),
    state: projectIncidentLog({ ...projected, entries }, opts),
  };
}

function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export function exportIncidentCsv(state: IncidentLogState, query: IncidentQuery = {}): string {
  const header = ['id', 'house', 'houseLabel', 'scenario', 'scenarioLabel', 'severity', 'status', 'title', 'openedAt', 'updatedAt', 'notes'];
  const rows = filterIncidents(state, query).map((entry) =>
    [
      entry.id,
      entry.house,
      HOUSE_LABEL[entry.house],
      entry.scenario,
      SCENARIO_LABEL[entry.scenario],
      entry.severity,
      entry.status,
      entry.title,
      entry.openedAt,
      entry.updatedAt,
      entry.notes.map((note) => `${note.at} ${note.text}`).join(' | '),
    ]
      .map(csvCell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function exportIncidentJson(state: IncidentLogState, query: IncidentQuery = {}): string {
  const entries = filterIncidents(state, query).map((entry) => ({
    id: entry.id,
    house: entry.house,
    houseLabel: HOUSE_LABEL[entry.house],
    scenario: entry.scenario,
    scenarioLabel: SCENARIO_LABEL[entry.scenario],
    severity: entry.severity,
    status: entry.status,
    title: entry.title,
    openedAt: entry.openedAt,
    updatedAt: entry.updatedAt,
    notes: entry.notes.map((note) => ({ id: note.id, at: note.at, text: note.text })),
  }));
  return JSON.stringify({ version: PLAYBOOK_VERSION, entries, counts: incidentCounts(state, query) }, null, 2);
}

function parseIncidentLog(raw: string | null): IncidentLogState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== PLAYBOOK_VERSION || !Array.isArray(parsed.entries)) return null;
    return sanitizeIncidentLog({
      version: PLAYBOOK_VERSION,
      entries: parsed.entries as IncidentEntry[],
      checks: Array.isArray(parsed.checks) ? (parsed.checks as ChecklistMark[]) : [],
    });
  } catch {
    return null;
  }
}

export function loadIncidentLog(store: Storage, opts?: IncidentOptions): IncidentLogState {
  try {
    return projectIncidentLog(parseIncidentLog(store.getItem(INCIDENT_STORAGE_KEY)) ?? emptyIncidentLog(), opts);
  } catch {
    return projectIncidentLog(emptyIncidentLog(), opts);
  }
}

export function saveIncidentLog(store: Storage, state: IncidentLogState, opts?: IncidentOptions): void {
  const clean = sanitizeIncidentLog(state);
  const next = opts?.hideLindon === true ? mergeLindon(readStored(store), projectIncidentLog(clean, { hideLindon: true })) : clean;
  try {
    store.setItem(INCIDENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}

function readStored(store: Storage): IncidentLogState {
  try {
    return parseIncidentLog(store.getItem(INCIDENT_STORAGE_KEY)) ?? emptyIncidentLog();
  } catch {
    return emptyIncidentLog();
  }
}
