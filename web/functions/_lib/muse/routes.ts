/**
 * The REST routes a bot can call with its bearer. This is the source the OpenAPI spec, the agent
 * map, and `/llms.txt` all describe, so a route that exists here is discoverable in one place.
 *
 * Keep this list honest: a route that is not in it will not appear in the spec, and a bot that reads
 * only the spec will never call it.
 */
export type BotRoute = {
  path: string;
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  operationId: string;
  summary: string;
  /** True when the response can change a rate, a booking, or money. Most routes are false. */
  writes: boolean;
  /** True when the route is reachable without a bearer, usually a token in the path. */
  public?: boolean;
  /** The path parameter name, when the route takes one. */
  param?: string;
  /** A short note an agent needs before calling it. */
  note?: string;
};

const ok = { '200': { description: 'OK' } };
const guarded = {
  '200': { description: 'OK' },
  '401': { description: 'Missing or wrong bearer, or no dashboard password configured' },
};
const written = {
  '200': { description: 'OK' },
  '201': { description: 'Created' },
  '400': { description: 'The request was refused; the error says why' },
  '401': { description: 'Missing or wrong bearer, or no dashboard password configured' },
  '409': { description: 'Refused because of a current state, such as a clashing night' },
  '503': { description: 'Storage could not be read; nothing was written over it' },
};

/** Readable responses that carry no write. */
export const READ_ROUTES: BotRoute[] = [
  {
    path: '/api/portfolio/metrics',
    method: 'get',
    operationId: 'getPortfolioMetrics',
    summary: 'Monthly metrics for Ranch, Lindon, and River, with the expense and booking lists',
    writes: false,
  },
  {
    path: '/api/portfolio/history',
    method: 'get',
    operationId: 'getPortfolioHistory',
    summary: 'Month-by-month history for the report chart',
    writes: false,
  },
  {
    path: '/api/portfolio/snapshot',
    method: 'get',
    operationId: 'getPortfolioSnapshot',
    summary: 'Live snapshot: upcoming stays including River units and combos, the River property list, bills, cash with as-of, outgoing queue, and Brandon take',
    writes: false,
    note: 'Optional ?month=YYYY-MM. Past months are actuals, the current month is month-to-date plus booked remainder, future months are a booked projection. Cash is display-only and never enters profit math. Until Hospitable cleaning tasks are mirrored, cleaningQueueComplete is false. riverProperties lists the whole house, the three units, and the three combos (river-main-wing, river-main-suite, river-wing-suite) with capacity and upcoming stay count. Combo rent is counted once under river.',
  },
  {
    path: '/api/portfolio/cash',
    method: 'get',
    operationId: 'getPortfolioCash',
    summary: 'Latest cash snapshot per account, each with its as-of stamp',
    writes: false,
    note: 'Display only. Balances never enter profit math. UML holds no bank credentials.',
  },
  {
    path: '/api/bills',
    method: 'get',
    operationId: 'listBills',
    summary: 'Bills and payables, optionally due within N days',
    writes: false,
    note: 'Optional ?dueWithinDays=. Seeded mortgages and Utopia Fiber are included.',
  },
  {
    path: '/api/payments',
    method: 'get',
    operationId: 'listPayments',
    summary: 'Melio payment queue fed by bills, completed cleanings, and partner distributions',
    writes: false,
    note: 'Bank details stay with Melio. Auto-debit mortgages are marked auto-paid and never sent twice.',
  },
  {
    path: '/api/payments/payees',
    method: 'get',
    operationId: 'listPayees',
    summary: 'Payee registry. Bank details are held by Melio and never stored here.',
    writes: false,
  },
  {
    path: '/api/operations/cleaning',
    method: 'get',
    operationId: 'listCleaningTasks',
    summary: 'UML cleaning tasks, including auto-created checkout turns for whole houses, River units, and River combos',
    writes: false,
  },
  {
    path: '/api/expenses/archive',
    method: 'get',
    operationId: 'listExpenseArchive',
    summary: 'Removed expenses that can be restored',
    writes: false,
    note: 'An archived row is not in any total, report, or statement. This is not a second ledger.',
  },
  {
    path: '/api/expenses/archive',
    method: 'post',
    operationId: 'restoreExpense',
    summary: 'Put one removed expense back exactly as it was',
    writes: true,
    note: 'Needs ?restore=<id>. The row returns with its receipt still readable, because a delete no longer touches storage. A row already on the books is refused rather than duplicated.',
  },
  {
    path: '/api/expenses/archive',
    method: 'delete',
    operationId: 'purgeExpense',
    summary: 'Drop an archived expense and its files for good',
    writes: true,
    note: 'Needs ?purge=<id>. The only path that deletes a receipt. Refuses a live expense, so nothing can skip the archive. Cannot be undone.',
  },
  { path: '/api/expenses', method: 'get', operationId: 'listExpenses', summary: 'The expense ledger', writes: false },
  {
    path: '/api/expenses/{id}',
    method: 'patch',
    operationId: 'updateExpense',
    summary: 'Edit one expense',
    writes: true,
    param: 'id',
  },
  {
    path: '/api/expenses/{id}',
    method: 'delete',
    operationId: 'deleteExpense',
    summary: 'Archive and remove one expense',
    writes: true,
    param: 'id',
  },
  { path: '/api/reservations', method: 'get', operationId: 'listReservations', summary: 'Saved stays', writes: false },
  {
    path: '/api/reservations/{id}',
    method: 'get',
    operationId: 'getReservation',
    summary: 'One saved stay by id',
    writes: false,
    param: 'id',
  },
  {
    path: '/api/reservations/{id}/dossier',
    method: 'get',
    operationId: 'getGuestDossier',
    summary: 'Guest dossier for one stay: booking, surveys, payout provenance, and stay requests',
    writes: false,
    param: 'id',
  },
  {
    path: '/api/pricing/base-rates',
    method: 'get',
    operationId: 'listBaseNightlyRates',
    summary: 'Host-net nightly base rates set by manage_pricing set_rates',
    writes: false,
  },
  {
    path: '/api/pricing/river-units',
    method: 'get',
    operationId: 'listRiverUnits',
    summary: 'River units and River combos with capacity, rates, and free nights',
    writes: false,
    note: 'combos lists river-main-wing, river-main-suite, and river-wing-suite with their units, Hospitable property id, base rate, fees, minimum stay, and free nights. Read-only.',
  },
  { path: '/api/surveys', method: 'get', operationId: 'listSurveys', summary: 'Guest surveys and their tokens', writes: false },
  {
    path: '/api/book/requests',
    method: 'get',
    operationId: 'listBookingRequests',
    summary: 'Direct requests with taken and accepted flags',
    writes: false,
    note: 'A request that is already a booking shows accepted: true. Accepting it again is refused.',
  },
  {
    path: '/api/book/holds',
    method: 'get',
    operationId: 'listBookingHolds',
    summary: 'Date holds that still block a guest',
    writes: false,
  },  {
    path: '/api/clean/links',
    method: 'get',
    operationId: 'listCleanLinks',
    summary: 'Cleaner links and how often each was opened',
    writes: false,
  },
  {
    path: '/api/clean/progress',
    method: 'get',
    operationId: 'getCleanProgress',
    summary: 'What cleaners have ticked, with a summary',
    writes: false,
  },
  {
    path: '/api/clean/photos',
    method: 'get',
    operationId: 'getCleanPhotoTurns',
    summary: 'Room photos cleaners uploaded, grouped by turn',
    writes: false,
    note: 'Only a turn that is on the desk is listed. A photo carries a time and no guest name.',
  },
  {
    path: '/api/owner/links',
    method: 'get',
    operationId: 'listOwnerLinks',
    summary: "Todd's read-only links",
    writes: false,
  },
  {
    path: '/api/pricing/snapshots',
    method: 'get',
    operationId: 'listCompSnapshots',
    summary: 'Saved comps and the asks they carry',
    writes: false,
  },
  {
    path: '/api/stay-guide/{token}/stay-message',
    method: 'get',
    operationId: 'listStayMessages',
    summary: 'Which stay messages are right to send today',
    writes: false,
  },
  {
    path: '/api/stay-guide/{token}/stay-message',
    method: 'post',
    operationId: 'sendStayMessage',
    summary: 'Send one stay message to the guest, by hand',
    writes: true,
    note: 'Needs { id, to }. Sends exactly one message, only on a day it is appropriate for, never twice, and never with a price, door code, or password. A message that points at the stay page is refused while the guest app is off for that house. Nothing is scheduled: no message goes out on its own.',
  },
  {
    path: '/api/pricing/approved-rates',
    method: 'get',
    operationId: 'listApprovedRates',
    summary: 'Guest prices the host approved',
    writes: false,
  },
  {
    path: '/api/pricing/approved-rates',
    method: 'post',
    operationId: 'approveRate',
    summary: 'Approve one night so this site quotes that price',
    writes: true,
    note: 'Needs { house, date, guest }. This is the only path by which a comp-driven price reaches a guest. Refused on a booked, closed, held, or paused night, and refused outside the floor, the ceiling, the daily raise cap, and the published 20% promotion. It writes the price this site quotes; it does not send anything to Airbnb, VRBO, or Hospitable.',
  },
  {
    path: '/api/pricing/approved-rates',
    method: 'delete',
    operationId: 'clearApprovedRate',
    summary: 'Take one approved night back',
    writes: true,
    note: 'Needs ?house=&date=. The night returns to the published card.',
  },
  {
    path: '/api/pricing/push-plan',
    method: 'get',
    operationId: 'getRatePushPlan',
    summary: 'What a rate push would change, with sends:false',
    writes: false,
    note: 'This route has no writer. A booked, closed, paused, locked, or held night is never in the plan.',
  },
  {
    path: '/api/pricing/shadow-days',
    method: 'get',
    operationId: 'getShadowDays',
    summary: 'The durable seven-day shadow clock',
    writes: false,
    note: 'The Hospitable write token is never returned.',
  },
  {
    path: '/api/guest-guide',
    method: 'get',
    operationId: 'getGuestGuides',
    summary: 'Each house guest app',
    writes: false,
    note: 'For a caller with the bearer: the whole guide. For anyone else: doorCode, wifiName, wifiPassword, and doorNotes are blanked.',
  },
  {
    path: '/api/market/overview',
    method: 'get',
    operationId: 'getMarketOverview',
    summary: 'The sample comp board and shadow rate band for one house',
    writes: false,
  },
  {
    path: '/api/auth/session',
    method: 'get',
    operationId: 'getSession',
    summary: 'Whether the caller is authenticated, and whether the site has a password at all',
    writes: false,
  },
  {
    path: '/api/agent/map',
    method: 'get',
    operationId: 'getAgentMap',
    summary: 'This machine-readable map',
    writes: false,
  },
  {
    path: '/api/platform/health',
    method: 'get',
    operationId: 'getPlatformHealth',
    summary: 'Which bindings and keys exist. No secret values.',
    writes: false,
  },
  {
    path: '/api/platform/registry',
    method: 'get',
    operationId: 'getFeatureRegistry',
    summary: 'The competitor feature catalog, plus how many rows the market database holds. POST seeds it with an upsert that deletes nothing.',
    writes: false,
  },
  {
    path: '/api/platform/funnel',
    method: 'get',
    operationId: 'getFunnelCounts',
    summary: 'Funnel counts from the market database. Counts only, no identity.',
    writes: false,
  },
  {
    path: '/api/funnel',
    method: 'post',
    operationId: 'recordFunnelStep',
    summary: 'Record one funnel step with a house. No address, name, phone, or device. Refuses a step outside the four or a full day.',
    writes: true,
    public: true,
  },
  {
    path: '/api/platform/status',
    method: 'get',
    operationId: 'getPlatformStatus',
    summary: 'The morning list of missing keys. Checkout is not armed and nothing is sent.',
    writes: false,
  },
  {
    path: '/api/platform/conditions',
    method: 'get',
    operationId: 'getConditions',
    summary:
      'Live snow at Sundance, a three-day forecast per house, Provo River discharge at Vivian Park from USGS, and any winter alert. No weather key is needed. A failed river read is not reported as calm water. It decides whether to suggest the plow and sends nothing.',
    writes: false,
  },
  {
    path: '/api/platform/switches',
    method: 'get',
    operationId: 'getAgentSwitches',
    summary:
      'The three switches a host may set — the morning text, snow in that text, and recording a shadow day from the morning run — plus the two that stay locked and why. A store that cannot be read reports every switch off with ok:false.',
    writes: false,
  },
  {
    path: '/api/platform/stay-requests',
    method: 'get',
    operationId: 'listHostStayRequests',
    summary:
      'Add-ons waiting on the host desk, plus recent marks. Host only. An owner does not receive Lindon. A list that cannot be read is not an empty list. Sends nothing and does not move a booking.',
    writes: false,
  },
  {
    path: '/api/platform/owner-transfers',
    method: 'get',
    operationId: 'listOwnerTransfers',
    summary:
      'Transfers a host recorded as sent to Todd, or returned by him, for Ranch, River, or both. Host only. A list that cannot be read is not nothing sent. Does not change his share, a booking, or an expense.',
    writes: false,
  },
  {
    path: '/api/platform/approvals',
    method: 'get',
    operationId: 'listApprovals',
    summary:
      'Refunds and guardrail overrides that are waiting, plus recent decisions. Host only. A queue that cannot be read is not an empty queue. Sends nothing.',
    writes: false,
  },
  {
    path: '/api/platform/daily',
    method: 'post',
    operationId: 'runMorningDigest',
    summary:
      'The morning run: records today\'s shadow day from the live calendar, builds the morning list, reads the snow when that switch is on, and sends at most one text to the host per date. Authorised by a host session or the worker\'s CRON_SECRET bearer, which is accepted on this route only.',
    writes: true,
  },
  {
    path: '/api/platform/daily',
    method: 'get',
    operationId: 'readMorningDigestSetup',
    summary: 'What the morning run would use: the three switches, whether Twilio is configured, and whether a recipient is set. Sends nothing.',
    writes: false,
  },
  {
    path: '/api/stay-guide/{token}/requests',
    method: 'get',
    operationId: 'listStayRequests',
    summary:
      'Add-ons this stay has filed. The token is the credential. Sends nothing and does not move the booking. A list that cannot be read is not an empty list.',
    writes: false,
    public: true,
    param: 'token',
  },
  {
    path: '/api/stay-guide/{token}/conditions',
    method: 'get',
    operationId: 'getStayConditions',
    summary:
      'The three-day forecast and any winter advisory for the house behind a stay token. The token is the credential. Carries weather only — no name, no dates, no door code.',
    writes: false,
    public: true,
    param: 'token',
  },
  {
    path: '/api/book/quote',
    method: 'get',
    operationId: 'getTaxQuote',
    summary: 'An unconfirmed Utah tax estimate. It is not added to the quoted stay and nothing is charged.',
    writes: false,
    public: true,
  },
  {
    path: '/api/book/turnstile',
    method: 'get',
    operationId: 'getTurnstileConfig',
    summary: 'The public Turnstile site key, and whether a bot check is enforced. Never the secret.',
    writes: false,
    public: true,
  },
  {
    path: '/api/pricing/pause',
    method: 'get',
    operationId: 'getPricingPause',
    summary: 'The per-house pricing kill switch. A switch that cannot be read reports every house paused, never off.',
    writes: false,
  },
  {
    path: '/api/pricing/changes',
    method: 'get',
    operationId: 'getRateChanges',
    summary: 'The rate change log, newest first, with the reason each night moved. Shadow rows only; nothing was sent.',
    writes: false,
  },
  {
    path: '/api/platform/audit',
    method: 'get',
    operationId: 'getAuditLog',
    summary: 'Who changed what, and when. Admin only. No amount, guest name, phone, or receipt body is recorded.',
    writes: false,
  },
  {
    path: '/api/mcp',
    method: 'get',
    operationId: 'listMcpTools',
    summary: 'Read-only tool names for the MCP-style endpoint.',
    writes: false,
    note: 'POST runs one of them. Bulk delete is refused. Expenses, bookings, and receipts are not changed.',
  },
  {
    path: '/api/muse/governance',
    method: 'get',
    operationId: 'getMuseSiteGovernance',
    summary: 'Full UtahMountainLuxury.com governance state, 19-worker builder roster, feature gate, live overrides, and rollback history.',
    writes: false,
  },
  {
    path: '/api/amanda/governance',
    method: 'get',
    operationId: 'getAmandaSiteGovernance',
    summary: 'Same supreme governance state for Amanda.',
    writes: false,
  },
  {
    path: '/api/public/site-control',
    method: 'get',
    operationId: 'getPublicSiteControl',
    summary: 'Public read-only projection of live storefront content/design overrides, booking policy, and active module flags governed by Muse and Amanda.',
    writes: false,
    public: true,
  },
];

/** Responses that change a record. Listed apart so a reader sees the difference at a glance. */
export const WRITE_ROUTES: BotRoute[] = [
  {
    path: '/api/stay-guide/{token}/requests',
    method: 'post',
    operationId: 'fileStayRequest',
    summary:
      'File or withdraw an early arrival, a later checkout, the hot tub, or a grocery drop for this stay. The token is the credential. Sends no text and does not move the booking.',
    writes: true,
    public: true,
    param: 'token',
    note: 'Needs { kind, on }. A note may not carry an address or a phone number. Turning it off declines the waiting row. A row the host already marked is left as it is.',
  },
  {
    path: '/api/platform/stay-requests',
    method: 'post',
    operationId: 'decideStayRequest',
    summary:
      'Mark a guest add-on noted or declined. Host only. An owner cannot mark a Lindon request. The mark sends no text, charges nothing, and does not move the booking.',
    writes: true,
    note: 'Needs { id, decision: "noted" | "declined" }.',
  },
  {
    path: '/api/platform/owner-transfers',
    method: 'post',
    operationId: 'recordOrVoidOwnerTransfer',
    summary:
      'Record a transfer against Todd’s Ranch and River share, or void one already recorded. Host only. An owner is refused. Lindon is refused. The row does not change his share, a booking, or an expense.',
    writes: true,
    note: 'Needs { house, amountCents, paidOn } or { id, void: true }. A note may not carry an address or a phone number. Voiding keeps the row.',
  },
  {
    path: '/api/platform/approvals',
    method: 'post',
    operationId: 'fileOrDecideApproval',
    summary:
      'File a refund or a guardrail override, or mark one that is already waiting. Host only. The mark sends no text and does not change a booking, an expense, a receipt, or a published rate.',
    writes: true,
    note: 'The decision is a mark on this list. It does not refund a guest, publish a rate, or send a text.',
  },
  {
    path: '/api/book/accept',
    method: 'post',
    operationId: 'acceptBookingRequest',
    summary: 'Turn a saved request into a booking',
    writes: true,
    note: 'Needs { id, payout }. Refuses a second accept and a night already on that house. Mints the guest /stay/:token link and emails the confirmation — the route itself sends that mail with no confirm step, so a direct caller books and emails in one call. Never charges a card.',
  },
  {
    path: '/api/book/holds',
    method: 'post',
    operationId: 'releaseBookingHold',
    summary: 'Let a hold go by id or requestId',
    writes: true,
  },
  {
    path: '/api/book/decline',
    method: 'post',
    operationId: 'declineBookingRequest',
    summary: 'Decline a saved request with a reason',
    writes: true,
    note: 'Needs { id, reason } where reason is dates-taken, too-many-guests, minimum-stay, maintenance, owner-stay, or other. Records the decision, lets the hold go, and tells the guest the dates are not available. Refuses a request that is already a booking. Books nothing.',
  },
  {
    path: '/api/clean/links',
    method: 'post',
    operationId: 'mintCleanLink',
    summary: 'Make a cleaner link',
    writes: true,
    note: 'Needs { label }. It is not texted from here.',
  },
  {
    path: '/api/clean/links',
    method: 'delete',
    operationId: 'revokeCleanLink',
    summary: 'Take a cleaner link back',
    writes: true,
  },
  {
    path: '/api/owner/links',
    method: 'post',
    operationId: 'mintOwnerLink',
    summary: "Make Todd's read-only link",
    writes: true,
  },
  {
    path: '/api/pricing/comp-set',
    method: 'post',
    operationId: 'saveComp',
    summary: 'Save a real comp',
    writes: true,
    note: 'Needs sleeps and distanceMi. A comp without them cannot set the rate band.',
  },
  {
    path: '/api/pricing/snapshots',
    method: 'post',
    operationId: 'saveCompAsks',
    summary: 'Record the asks a saved comp lists',
    writes: true,
    note: 'Needs { compId, asks: [{ date, nightlyRate }] }, up to 120 nights per save. A comp sets the band only on a night that carries a saved ask, so without this the live band never activates. Every row is checked before any is written.',
  },
  {
    path: '/api/pricing/shadow-days',
    method: 'post',
    operationId: 'saveShadowDay',
    summary: 'Save one Denver shadow day',
    writes: true,
    note: 'A digest that could be sent is refused. A day that could not read the calendar removes its date.',
  },
  {
    path: '/api/expenses',
    method: 'post',
    operationId: 'createExpense',
    summary: 'Save one expense',
    writes: true,
  },
  {
    path: '/api/reservations',
    method: 'post',
    operationId: 'createReservation',
    summary: 'Save a new stay. Channel payouts are recorded afterwards with POST /api/reservations/channel-payouts.',
    writes: true,
  },
  {
    path: '/api/reservations/{id}',
    method: 'patch',
    operationId: 'updateReservation',
    summary: 'Edit one booking’s status, notes, contacts, confirmation code, source, or a non-channel payout',
    writes: true,
    param: 'id',
    note: 'Airbnb and Vrbo payouts are refused here. Use POST /api/reservations/channel-payouts with mode verify, or manage_reservations action record_payout.',
  },
  {
    path: '/api/reservations/{id}',
    method: 'delete',
    operationId: 'deleteReservation',
    summary: 'Remove a custom stay or hide a built-in stay',
    writes: true,
    param: 'id',
  },
  {
    path: '/api/reservations/channel-payouts',
    method: 'post',
    operationId: 'recordChannelPayout',
    summary: 'Import a paid statement or record a host-verified platform payout',
    writes: true,
    note: 'mode verify needs reservationId and amountUsd (or amount). This is the API path that sets payout, stores provenance, and clears channelPayoutPending.',
  },
  {
    path: '/api/calendar/sync',
    method: 'post',
    operationId: 'syncCalendar',
    summary: 'Force a Hospitable/iCal reservation resync and return the report',
    writes: true,
    note: 'Also ingests River unit and River combo bookings, corrects date mismatches, mirrors Hospitable cleaning tasks, and creates UML checkout cleaning tasks.',
  },
  {
    path: '/api/portfolio/cash',
    method: 'post',
    operationId: 'recordCashSnapshot',
    summary: 'Write a cash snapshot. Torque Plaid sync is the writer.',
    writes: true,
    note: 'Body { bank, accountName, mask, current, available, asOf } or { accounts: [...] }. asOf is required. Display only.',
  },
  {
    path: '/api/bills',
    method: 'post',
    operationId: 'createBill',
    summary: 'Create a bill',
    writes: true,
  },
  {
    path: '/api/bills/{id}',
    method: 'patch',
    operationId: 'updateBill',
    summary: 'Update a bill',
    writes: true,
    param: 'id',
  },
  {
    path: '/api/bills/{id}',
    method: 'delete',
    operationId: 'deleteBill',
    summary: 'Delete a bill',
    writes: true,
    param: 'id',
  },
  {
    path: '/api/bills/{id}/pay',
    method: 'post',
    operationId: 'payBill',
    summary: 'Mark a bill paid, log the linked expense, and open the next recurrence',
    writes: true,
    param: 'id',
  },
  {
    path: '/api/payments/payees',
    method: 'post',
    operationId: 'upsertPayee',
    summary: 'Create or update a payee. Account and routing numbers are refused.',
    writes: true,
  },
  {
    path: '/api/payments/approve',
    method: 'post',
    operationId: 'approvePayments',
    summary: 'Approve one payment or a batch. Auto-debit rows are skipped.',
    writes: true,
    note: 'UML queues and tracks. Melio sends ACH from Chase …5205 once that account is connected. UML holds no Melio credentials.',
  },
  {
    path: '/api/payments/{id}/observe',
    method: 'post',
    operationId: 'observePaymentDebit',
    summary: 'Mark a payment sent, or paid when the debit is observed on …5205',
    writes: true,
    param: 'id',
  },
  {
    path: '/api/operations/cleaning',
    method: 'post',
    operationId: 'updateCleaningTask',
    summary: 'Notify, accept, decline, complete, or mark paid a cleaning task',
    writes: true,
    note: 'Needs { id, action }. complete writes the cleaner-pay expense and queues the outgoing payment.',
  },
  {
    path: '/api/book/requests/{id}',
    method: 'delete',
    operationId: 'dismissBookingRequest',
    summary: 'Silently remove a direct booking request. No guest notification.',
    writes: true,
    param: 'id',
    note: 'Same rules as POST /api/book/discard. sent is always 0.',
  },
  {
    path: '/api/calendar/blocks',
    method: 'get',
    operationId: 'listCalendarBlocks',
    summary: 'Calendar blocks',
    writes: false,
  },
  {
    path: '/api/surveys/send',
    method: 'post',
    operationId: 'sendGuestSurvey',
    summary: 'Send a guest survey for one stay',
    writes: true,
  },
  {
    path: '/api/mcp',
    method: 'post',
    operationId: 'callMcpTool',
    summary: 'Run one read-only tool. Refuses a bulk delete.',
    writes: true,
    note: 'Does not change expenses, bookings, or receipts.',
  },
  {
    path: '/api/hooks/hospitable',
    method: 'post',
    operationId: 'hookHospitable',
    summary: 'Hospitable webhook. A bad signature is refused and the books are not written.',
    writes: true,
    public: true,
  },
  {
    path: '/api/hooks/stripe',
    method: 'post',
    operationId: 'hookStripe',
    summary: 'Stripe webhook. A bad signature is refused and the books are not written.',
    writes: true,
    public: true,
  },
  {
    path: '/api/hooks/seam',
    method: 'post',
    operationId: 'hookSeam',
    summary: 'Seam webhook. A bad signature is refused and the books are not written.',
    writes: true,
    public: true,
  },
  {
    path: '/api/muse/governance',
    method: 'post',
    operationId: 'executeMuseGovernance',
    summary: 'Execute any live site governance command immediately: review/approve/override/rollback worker modules, edit content/design/booking/pricing rules, steer autonomous loop queue, or trigger deploy.',
    writes: true,
  },
  {
    path: '/api/amanda/governance',
    method: 'post',
    operationId: 'executeAmandaGovernance',
    summary: 'Same immediate supreme site governance execution for Amanda.',
    writes: true,
  },
];

const SORTED = (routes: BotRoute[]) =>
  [...routes].sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));

/** Every documented bot route, reads first then writes. */
export function botRoutes(): BotRoute[] {
  return [...SORTED(READ_ROUTES), ...SORTED(WRITE_ROUTES)];
}

/** Just the paths, for a map or a doc that lists them. */
export function botRoutePaths(): string[] {
  return [...new Set(botRoutes().map((route) => route.path))];
}

/** Paths for which a parameterised, token-in-the-path variant exists and needs no bearer. */
export const PUBLIC_TOKEN_ROUTES = [
  '/api/owner/{token}',
  '/api/clean/{token}',
  '/api/clean/{token}/photos',
  '/api/stay-guide/{token}',
  '/api/stay-preferences/{token}',
  '/api/book/request/{token}',
];

export { ok, guarded, written };
