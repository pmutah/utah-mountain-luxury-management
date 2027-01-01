import { calculateMetrics, isExpenseProperty, propertyName } from '../data';
import { mergeAllExpenses, saveCustomExpenses, loadCustomExpenses, newExpenseId, withReceiptUrls } from '../expenses';
import { archiveExpense } from '../expense-archive';
import { storeReceiptForExpense, appendReceiptWarning } from '../receipt-store';
import { parsePaidBy, summarizePartnerContributions, tracksPartnerContributions } from '../paid-by';
import { parseConstructionStage } from '../construction/types';
import { loadExtraCleaningFees } from '../kv';
import { kvGet, storageReadPaused } from '../kv-json';
import { authCookieHeader } from '../auth';
import { propertyShareCatalog } from '../../../src/content/properties';
import { occupiedNights } from '../../../src/lib/availability';
import { CHANNEL_PAYOUT_BASIS_NOTE, receivedPayoutView, usesChannelPayout } from '../../../src/lib/channel-payout';
import { guardNight } from '../market/rate-engine';
import { loadComps, opportunities, pickTop } from '../../../src/lib/platform/market-intel';
import {
  getAllReservations,
  filterReservations,
  findReservationAnyStatus,
  createReservation,
  updateReservationStatus,
  updateReservation,
  deleteReservation,
} from '../reservations-store';
import { dollarsToCents, recordVerifiedPayout } from '../record-payout';
import { loadSurveys } from '../survey-store';
import { listStayRequests } from '../platform/stay-request-store';
import { addDays, isRealDay } from '../../../src/lib/market/dates';
import {
  loadCalendarBlocks,
  addCalendarBlock,
  updateCalendarBlock,
  deleteCalendarBlock,
  syncIcalAndReservations,
  findCalendarGaps,
  checkCalendarDiscrepancies,
  loadIcalFeeds,
  saveIcalFeeds,
} from '../calendar-store';
import {
  loadOpsTasks,
  createOpsTask,
  updateOpsTask,
  loadPropertyConfig,
  draftGuestCheckInMessage,
  draftCleanerNotification,
  createEmailDraft,
} from '../operations-store';
import { gmailSearch, gmailCreateDraft, loadGmailTokens } from '../gmail-store';
import {
  loadCompSet,
  addCompListing,
  refreshCompPrices,
  compareMarket,
  loadPricingAlerts,
  addPriceSnapshot,
  dismissPricingAlert,
  runPricingAlertCheck,
  loadBaseNightlyRates,
  saveBaseNightlyRates,
} from '../pricing-store';
import { buildYieldPlan, suggestRateAdjustment } from '../pricing-doctrine';
import { annotateYieldPlan, applySharedWork, type WorkOwner } from '../agent-work';
import type { AgentEnv, PropertyId, ToolStep } from './types';
import { parseCashSnapshot, recordCashSnapshot, latestCashAccounts } from '../cash-store';
import {
  billsDueWithin,
  createBill,
  deleteBill,
  loadBills,
  markBillPaid,
  parseBillInput,
  updateBill,
} from '../bills-store';
import { ensureCheckoutCleaningTasks, completeCleaningTask, notifyCleanerForTask, setCleanerAssignment } from '../cleaning-ops';
import {
  approvePayments,
  loadPayees,
  markPaymentDebitObserved,
  refreshPaymentQueue,
  upsertPayee,
} from '../payments-store';
import { buildPortfolioSnapshot } from '../snapshot';
import { houseOfStay, houseRollingUpCombos, isRiverComboPropertyId, isStayPropertyId, stayPropertyName } from '../../../src/lib/stay-properties';
import { pushHostNetCalendar } from '../../../src/lib/market/rate-publish';
import { AIRBNB_KEEP, VRBO_KEEP } from '../../../src/lib/revenue-goals';
import { bookingInbox } from '../../../src/lib/booking-inbox';
import { suggestedPayoutLine, suggestedPayouts } from '../../../src/lib/payout-suggest';
import { isDeclineReason } from '../../../src/lib/booking-decline';
import { denverToday } from '../../../src/lib/market/dates';
import { buildTurnovers } from '../../../src/lib/today';
import { isCompHouse } from '../../../src/lib/market/comp-house';
import type { StaySpan } from '../../../src/lib/availability';
import type { Expense as ClientExpense, Reservation as ClientReservation } from '../../../src/lib/api';
import { buildTaxYearPacket } from '../../../src/lib/tax-prep';
import {
  simulateCostSegregation,
  sumLoggedConstructionSpend,
  type BonusRateOption,
  type CostSegProfileId,
} from '../../../src/lib/cost-seg';
import { reconcileStatementAgainstExpenses } from '../../../src/lib/statement-reconciler';
import { onRequestPost as acceptRoute } from '../../api/book/accept';
import { onRequestPost as declineRoute } from '../../api/book/decline';
import { onRequestPost as discardRoute } from '../../api/book/discard';
import { runGovernanceAction } from '../muse/governance';
import {
  executeSmartCommand,
  listSmartAudit,
  providerConnectivity,
  readPropertyStates,
  runPropertyScene,
  seedDefaultDevicesIfEmpty,
  summarizeDevices,
} from '../smart-home';
import {
  cardRailStatus,
  listConciergeOrders,
  loadBudgetConfig,
  noteOrderFulfilled,
  refundConciergeOrder,
  savePropertyBudgetPolicy,
  setStayBudgetOverride,
  summarizeConciergeSpend,
} from '../concierge-purchasing';
import type { SceneId, SmartAction, HvacMode, RiverUnitScope } from '../../../src/lib/smart-home-types';
import type { ConciergeMerchant } from '../../../src/lib/concierge-budget-types';

export async function executeAgentTool(
  env: AgentEnv,
  name: string,
  args: Record<string, unknown>,
  actor: WorkOwner = 'co-host',
): Promise<{ result: Record<string, unknown>; step: ToolStep }> {
  const action = String(args.action ?? '');

  switch (name) {
    case 'manage_finances':
      return { result: await handleFinances(env, action, args), step: step(name, action) };
    case 'manage_reservations':
      return { result: await handleReservations(env, action, args), step: step(name, action) };
    case 'manage_calendar':
      return { result: await handleCalendar(env, action, args), step: step(name, action) };
    case 'manage_operations':
      return { result: await handleOperations(env, action, args), step: step(name, action) };
    case 'gmail_service':
      return { result: await handleGmail(env, action, args), step: step(name, action) };
    case 'manage_pricing':
      return { result: await handlePricing(env, action, args), step: step(name, action) };
    case 'shared_work': {
      const result = await applySharedWork(env, actor, args);
      return { result, step: { tool: name, action, summary: String(result.summary ?? result.error ?? 'Shared work') } };
    }
    case 'site_governance': {
      const result = await runGovernanceAction(env, actor, args);
      return {
        result,
        step: { tool: name, action: action || 'get_state', summary: String(result.summary ?? result.error ?? 'Site governance') },
      };
    }
    case 'smart_home_control': {
      const result = await handleSmartHome(env, actor, action, args);
      return {
        result,
        step: { tool: name, action: action || 'list_devices', summary: String(result.status ?? result.summary ?? result.error ?? 'Smart home') },
      };
    }
    case 'concierge_budget_control': {
      const result = await handleConciergeBudgets(env, actor, action, args);
      return {
        result,
        step: { tool: name, action: action || 'get_overview', summary: String(result.summary ?? result.error ?? 'Concierge budgets') },
      };
    }
    case 'property_share_links': {
      const house = typeof args.house === 'string' ? args.house : '';
      const links = propertyShareCatalog();
      const one = house ? links.find((page) => page.slug === house) : undefined;
      if (house && !one) {
        return {
          result: { error: 'house must be river, ranch, or lindon' },
          step: { tool: name, action: house, summary: 'Unknown house' },
        };
      }
      const result = one
        ? { ...one, send: false }
        : { links, send: false };
      return {
        result,
        step: { tool: name, action: house || 'list', summary: one?.url ?? links.map((page) => page.url).join(' ') },
      };
    }
    default:
      return {
        result: { error: `Unknown tool: ${name}` },
        step: { tool: name, action, summary: 'Unknown tool' },
      };
  }
}

function step(tool: string, action: string): ToolStep {
  const labels: Record<string, string> = {
    log_expense: 'Logging expense',
    list_expenses: 'Listing expenses',
    get_profit_summary: 'Calculating profit',
    get_partner_contributions: 'Checking partner contributions',
    get_tax_packet: 'Building Schedule E & §469 tax worksheet',
    simulate_cost_seg: 'Simulating cost-segregation & bonus depreciation',
    reconcile_statement: 'Reconciling bank statement against ledger',
    list: 'Checking reservations',
    get: 'Fetching reservation',
    create: 'Creating reservation',
    update_status: 'Updating reservation',
    create_block: 'Creating block',
    sync_ical: 'Syncing iCal feeds',
    find_gaps: 'Finding calendar gaps',
    check_discrepancies: 'Checking calendar discrepancies',
    refresh_comp_prices: 'Refreshing comp prices',
    compare_market: 'Comparing market rates',
    draft_guest_message: 'Drafting guest message',
    notify_cleaner: 'Drafting cleaner notification',
    search: 'Searching Gmail',
    draft_reply: 'Creating email draft',
  };
  return { tool, action, summary: labels[action] ?? `${tool}.${action}` };
}

async function handleFinances(
  env: AgentEnv,
  action: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  /*
   * The cleaning fees are read up front, and a store at its read limit now raises instead of quietly
   * returning defaults. An unhandled throw here would end the whole chat turn, so it becomes a result
   * the agent can read and report.
   */
  let fees;
  try {
    fees = await loadExtraCleaningFees(env);
  } catch (err) {
    if (storageReadPaused(err)) {
      return {
        error:
          'Saved fees and expenses could not be read just now, so no figure is reported. Nothing was written over them. Try again shortly.',
        refused: true,
      };
    }
    throw err;
  }
  const allExpenses = await mergeAllExpenses(env);
  const reservations = await getAllReservations(env);

  if (action === 'log_expense') {
    const propertyIdRaw = String(args.propertyId ?? '');
    if (!isExpenseProperty(propertyIdRaw)) {
      return { error: 'propertyId must be ranch, lindon, river, river-main, river-wing, river-suite, river-main-wing, river-main-suite, river-wing-suite, construction, or household' };
    }
    const month = String(args.month ?? new Date().toISOString().slice(0, 7));
    const amount = Number(args.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { error: 'propertyId and positive amount required' };
    }
    const paidBy = parsePaidBy(args.paidBy);
    const item = {
      id: newExpenseId(),
      propertyId: propertyIdRaw,
      month,
      category: String(args.category ?? (propertyIdRaw === 'household' ? 'Furnishings' : 'Other')),
      amount,
      vendor: args.vendor ? String(args.vendor) : undefined,
      note: args.note ? String(args.note) : undefined,
      stage: parseConstructionStage(args.stage),
      paidBy:
        propertyIdRaw === 'household'
          ? 'brandon'
          : tracksPartnerContributions(propertyIdRaw)
            ? (paidBy ?? 'brandon')
            : paidBy,
      createdAt: new Date().toISOString(),
    };
    const custom = await loadCustomExpenses(env);
    custom.push(item);
    await saveCustomExpenses(env, custom);
    return { ok: true, expense: item };
  }

  if (action === 'update_expense') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for update_expense' };
    const custom = await loadCustomExpenses(env);
    const idx = custom.findIndex((row) => row.id === id);
    if (idx < 0) return { error: 'Expense not found. Built-in seed rows cannot be edited; log a custom expense instead.' };
    const next = { ...custom[idx]! };
    if (args.amount !== undefined) {
      const amount = Number(args.amount);
      if (!Number.isFinite(amount) || amount <= 0) return { error: 'amount must be a positive number' };
      next.amount = amount;
    }
    if (args.category !== undefined) next.category = String(args.category);
    if (args.vendor !== undefined) next.vendor = String(args.vendor);
    if (args.note !== undefined) next.note = String(args.note);
    if (args.month !== undefined) next.month = String(args.month);
    if (args.propertyId !== undefined) {
      if (!isExpenseProperty(String(args.propertyId))) return { error: 'propertyId must be ranch, lindon, river, construction, or household' };
      next.propertyId = String(args.propertyId) as typeof next.propertyId;
    }
    const paidBy = parsePaidBy(args.paidBy);
    if (args.paidBy !== undefined) {
      if (!paidBy) return { error: 'paidBy must be brandon or todd' };
      next.paidBy = paidBy;
    }
    if (args.stage !== undefined) next.stage = parseConstructionStage(args.stage);
    custom[idx] = next;
    await saveCustomExpenses(env, custom);
    return { ok: true, expense: next };
  }

  if (action === 'delete_expense') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for delete_expense' };
    const custom = await loadCustomExpenses(env);
    const idx = custom.findIndex((row) => row.id === id);
    if (idx < 0) return { error: 'Expense not found or cannot delete built-in expense' };
    const expense = custom[idx]!;
    await archiveExpense(env, expense, args.note ? String(args.note) : undefined);
    custom.splice(idx, 1);
    await saveCustomExpenses(env, custom);
    return { ok: true, id, archived: true };
  }

  if (action === 'attach_receipt') {
    const id = String(args.id ?? '').trim();
    const receiptBase64 = typeof args.receiptBase64 === 'string' ? args.receiptBase64 : '';
    const receiptMimeType = typeof args.receiptMimeType === 'string' ? args.receiptMimeType : '';
    if (!id) return { error: 'id is required for attach_receipt' };
    if (!receiptBase64 || !receiptMimeType) return { error: 'receiptBase64 and receiptMimeType are required for attach_receipt' };
    const custom = await loadCustomExpenses(env);
    const idx = custom.findIndex((row) => row.id === id);
    if (idx < 0) return { error: 'Expense not found' };
    const expense = custom[idx]!;
    const { meta, warning } = await storeReceiptForExpense(env, expense.propertyId, expense.id, receiptBase64, receiptMimeType);
    if (!meta.receiptStoragePath) return { error: warning ?? 'Could not store bill file' };
    custom[idx] = { ...expense, ...meta, note: appendReceiptWarning(expense.note, warning) };
    await saveCustomExpenses(env, custom);
    const [enriched] = withReceiptUrls([custom[idx]!]);
    return { ok: true, expense: enriched };
  }

  if (action === 'list_expenses') {
    const propertyId = args.propertyId as PropertyId | undefined;
    const month = args.month ? String(args.month) : undefined;
    const paidBy = parsePaidBy(args.paidBy);
    /*
     * Mortgage rows used to be dropped here, silently, and `count` described the filtered list as
     * though it were the whole month. Asked "what are the Ranch House expenses for November 2026", the
     * agent summed the cleaning row, answered **$350**, and the mortgage's $3,133.36 was never in front
     * of it. The books hold $3,483.36 for that month.
     *
     * A tool that withholds rows from a total is not a filter, it is a wrong answer waiting to happen.
     * Everything is returned now, and the mortgage is flagged so the model can talk about it separately
     * if it wants to — a mortgage is a real cash cost and the biggest line on most months.
     */
    const list = allExpenses.filter((e) => {
      if (propertyId && e.propertyId !== propertyId && houseRollingUpCombos(e.propertyId) !== propertyId) return false;
      if (month && e.month !== month) return false;
      if (paidBy && e.paidBy !== paidBy) return false;
      return true;
    });
    const total = list.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    return {
      expenses: list.slice(0, 50),
      count: list.length,
      /** The sum of every row returned above, so a total never depends on the model adding up. */
      total: Math.round(total * 100) / 100,
      /** Said explicitly, because these rows are the ones that used to vanish. */
      mortgageIncluded: list.some((e) => e.category === 'Mortgage'),
      ...(list.length > 50 ? { truncated: true, note: `Showing the first 50 of ${list.length} rows; total covers all ${list.length}.` } : {}),
    };
  }

  if (action === 'get_partner_contributions') {
    const propertyId = String(args.propertyId ?? 'construction');
    if (!tracksPartnerContributions(propertyId)) {
      return { error: 'Partner contributions are tracked on the construction project only' };
    }
    const month = args.month ? String(args.month) : undefined;
    const summary = summarizePartnerContributions(allExpenses, propertyId, month);
    return {
      propertyId,
      month: month ?? 'all-time',
      labels: { brandon: 'Brandon & Stephanie', todd: 'Todd' },
      ...summary,
    };
  }

  if (action === 'get_profit_summary') {
    const start = String(args.startMonth ?? args.month ?? new Date().toISOString().slice(0, 7));
    const end = String(args.endMonth ?? start);
    const months: string[] = [];
    let [y, m] = start.split('-').map(Number);
    const [ey, em] = end.split('-').map(Number);
    while (y < ey || (y === ey && m <= em)) {
      months.push(`${y}-${String(m).padStart(2, '0')}`);
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
    let totalRevenue = 0;
    let totalProfit = 0;
    const byProperty: Record<string, { revenue: number; profit: number }> = {};
    /*
     * The owner share is computed by `calculateMetrics` and returned here, because the model cannot be
     * trusted to derive it. Asked for Todd's share on the Ranch, the agent took the house profit and
     * applied "20% fee then 50/50" to *it* — `$5,288.72 × 0.8 × 0.5 = $2,115.49`. The real figure is
     * **−$3,090.13**, a $5,205 error, because the fee is taken off revenue *before* cleaning and the
     * mortgage is subtracted after. Arithmetic that looks reasonable is worse than none.
     */
    const owner: Record<string, { todd: number | null; brandon: number | null; mgtFee: number | null }> = {};
    for (const month of months) {
      for (const pid of ['ranch', 'lindon', 'river'] as const) {
        const metrics = calculateMetrics(pid, month, fees, allExpenses, reservations);
        totalRevenue += metrics.revenue;
        totalProfit += metrics.profit;
        byProperty[pid] = byProperty[pid] ?? { revenue: 0, profit: 0 };
        byProperty[pid]!.revenue += metrics.revenue;
        byProperty[pid]!.profit += metrics.profit;
        owner[pid] = owner[pid] ?? { todd: null, brandon: null, mgtFee: null };
        if (pid === 'lindon') {
          // Lindon is Brandon's alone: no fee, Brandon takes the whole house profit.
          owner[pid]!.brandon = Math.round(((owner[pid]!.brandon ?? 0) + metrics.profit) * 100) / 100;
          owner[pid]!.mgtFee = 0;
        }
        if (metrics.dist) {
          owner[pid]!.todd = Math.round(((owner[pid]!.todd ?? 0) + metrics.dist.todd) * 100) / 100;
          owner[pid]!.brandon = Math.round(((owner[pid]!.brandon ?? 0) + metrics.dist.brandon) * 100) / 100;
          owner[pid]!.mgtFee = Math.round(((owner[pid]!.mgtFee ?? 0) + metrics.dist.mgtFee) * 100) / 100;
        }
      }
    }
    /*
     * `profit` here is the **house's** profit: revenue minus mortgage, cleaning, and operating costs.
     * It is not what a partner takes home. On the Ranch, 2026 year-to-date sums to `totalProfit`
     * +$5,288.72 while Todd's statement shows **−$3,090.13**, because the owner share is struck after the
     * 20% management fee and then split 50/50.
     *
     * Both are correct and they answer different questions. Returned bare, "profit $5,288.72" reads as
     * "what I made", which is the wrong number for a partner by $8,378.96. The response now names which
     * one it is and carries the owner split beside it, so the model does not have to guess.
     */
    return {
      startMonth: start,
      endMonth: end,
      totalRevenue,
      totalProfit,
      byProperty,
      months,
      /** The owner share, computed here so it is never derived by the model. */
      ownerShare: owner,
      /** What these figures are, and what they are not. */
      basis:
        `totalProfit is the house profit: revenue minus mortgage, cleaning, and operating costs. It is not a partner share. ownerShare carries the real partner split — Ranch/River fee is 20% of gross host revenue, profit = revenue − fee − all expenses, Brandon = fee + 50% of profit, Todd = 50% of profit; Lindon Brandon = house profit, no fee. ${CHANNEL_PAYOUT_BASIS_NOTE}`,
      ownerSplitNote:
        'Ranch and River: 20% management fee on gross host revenue to Brandon, then profit (revenue − fee − all expenses) split 50/50 Todd vs Brandon & Stephanie. Lindon is Brandon only: ownerShare.lindon.brandon is its house profit, no fee, Todd null. Quote ownerShare for a partner question; never multiply totalProfit by 0.8 and halve it, which is a different and smaller number.',
    };
  }

  if (action === 'get_tax_packet') {
    const year = typeof args.year === 'number' && Number.isInteger(args.year) ? args.year : 2026;
    const packet = buildTaxYearPacket({
      year,
      reservations: reservations as unknown as ClientReservation[],
      expenses: allExpenses as unknown as ClientExpense[],
      extraCleaningFees: fees,
    });
    if (packet.locked2025) {
      return {
        year,
        locked2025: true,
        lockReason: packet.lockReason,
        note: '2025 taxes were filed by Ben Campbell on Sept 15, 2026 (Fed refund $4,588 + Utah $2,105 = $6,693; Ranch +$35,675 Sch E; Lindon 100% Brandon with Clive $27,969.07 repair; River vacant pre-opening). Live worksheets run strictly for 2026+.',
        touchedBooks: false,
      };
    }
    return {
      year,
      locked2025: false,
      totalRents: packet.totalRents,
      totalDeductibleBefore1098: packet.totalDeductibleBefore1098,
      netBefore1098AndDepreciation: packet.netBefore1098AndDepreciation,
      totalCashDebtServiceMemo: packet.totalCashDebtServiceMemo,
      portfolioScheduleELines: packet.portfolioLines,
      properties: packet.properties.map((p) => ({
        propertyId: p.propertyId,
        name: p.name,
        rentsLine3: p.lines.line3_rents,
        deductibleBefore1098: p.deductibleOperatingTotal,
        netBefore1098AndDepreciation: p.netBefore1098AndDepreciation,
        missingReceiptsCount: p.missingReceiptsCount,
        enteredExpenseCount: p.enteredExpenseCount,
        assumedCleaningMemo: p.assumedCleaningMemo,
        lines: p.lines,
      })),
      strRules: packet.strRules,
      vendors1099: packet.vendors1099.filter((v) => v.amount >= 400),
      lodgingTax: {
        confirmed: packet.lodgingTax.confirmed,
        directEstimate: packet.lodgingTax.directEstimate,
        channelCollectedByOta: packet.lodgingTax.channelCollectedByOta,
      },
      cleanerEstimatedHours: packet.cleanerEstimatedHours,
      totalCleanerEstimatedHours: packet.totalCleanerEstimatedHours,
      note: 'CPA worksheet preview before Form 1098 mortgage interest and Form 4562 depreciation. Does not alter ledger rows.',
      touchedBooks: false,
    };
  }

  if (action === 'simulate_cost_seg') {
    const buildSpend = sumLoggedConstructionSpend(allExpenses as unknown as ClientExpense[]);
    const rawBasis = typeof args.grossBasisUsd === 'number' && Number.isFinite(args.grossBasisUsd) && args.grossBasisUsd > 0
      ? args.grossBasisUsd
      : buildSpend.total > 0
        ? buildSpend.total
        : 1_850_000;
    const landPct = typeof args.landValuePct === 'number' && Number.isFinite(args.landValuePct)
      ? Math.max(0, Math.min(0.5, args.landValuePct))
      : 0.18;
    const profileRaw = String(args.costSegProfile ?? 'luxury-lodge');
    const profileId: CostSegProfileId =
      profileRaw === 'conservative' || profileRaw === 'luxury-lodge' || profileRaw === 'high-amenity'
        ? profileRaw
        : 'luxury-lodge';
    const allowedBonus: BonusRateOption[] = [1, 0.8, 0.6, 0.4, 0];
    const bonusRate: BonusRateOption = allowedBonus.includes(args.bonusRate as BonusRateOption)
      ? (args.bonusRate as BonusRateOption)
      : 1;
    const placedMonth =
      typeof args.placedInServiceMonth === 'number' && Number.isInteger(args.placedInServiceMonth)
        ? args.placedInServiceMonth
        : 11;
    const marginalFedRate =
      typeof args.marginalFedRate === 'number' && args.marginalFedRate > 0 && args.marginalFedRate <= 0.45
        ? args.marginalFedRate
        : 0.32;
    const ownershipShare: 1 | 0.5 = args.ownershipShare === 1 ? 1 : 0.5;

    const simulation = simulateCostSegregation({
      grossBasisUsd: rawBasis,
      landValuePct: landPct,
      profileId,
      bonusRate,
      placedInServiceMonth: placedMonth,
      marginalFedRate,
      includeUtahTax: true,
      ownershipShare,
    });
    return {
      basisSource: typeof args.grossBasisUsd === 'number' ? 'caller-supplied' : buildSpend.total > 0 ? 'logged-river-build' : 'default-estimate',
      loggedBuildSpend: buildSpend,
      simulation,
      note: 'Planning estimate only for review with Ben Campbell. Requires an engineering cost-segregation study and §469 active STR qualification; touches no books.',
      touchedBooks: false,
    };
  }

  if (action === 'reconcile_statement') {
    const text = typeof args.statementText === 'string' ? args.statementText.trim() : '';
    if (!text) {
      return { error: 'statementText (pasted CSV or tab-separated lines) is required for reconcile_statement' };
    }
    const summary = reconcileStatementAgainstExpenses(text, allExpenses as unknown as ClientExpense[]);
    return {
      parsedCount: summary.parsedCount,
      skippedCount: summary.skippedCount,
      matchedCount: summary.matchedCount,
      missingCount: summary.missingCount,
      matchedTotalUsd: summary.matchedTotalUsd,
      missingTotalUsd: summary.missingTotalUsd,
      missingRows: summary.rows
        .filter((r) => r.status === 'missing')
        .slice(0, 40)
        .map((r) => ({
          date: r.line.dateIso,
          description: r.line.description,
          amount: r.line.amount,
          suggestedCategory: r.suggestedCategory,
          suggestedScheduleELine: r.suggestedScheduleELine,
        })),
      matchedRows: summary.rows
        .filter((r) => r.status === 'matched')
        .slice(0, 40)
        .map((r) => ({
          date: r.line.dateIso,
          description: r.line.description,
          amount: r.line.amount,
          expenseId: r.matchedExpense?.id,
          propertyId: r.matchedExpense?.propertyId,
          hasReceipt: r.matchedExpense?.hasReceipt,
        })),
      note: 'Read-only statement comparison against logged expenses. Nothing was added or modified on the books.',
      touchedBooks: false,
    };
  }

  if (action === 'record_cash_snapshot') {
    const parsed = parseCashSnapshot(args);
    if ('error' in parsed) return parsed;
    const saved = await recordCashSnapshot(env, parsed);
    return { ok: true, account: saved, displayOnly: true, profitMath: false };
  }

  if (action === 'list_cash') {
    const accounts = await latestCashAccounts(env);
    return { accounts, displayOnly: true, profitMath: false };
  }

  if (action === 'list_bills') {
    const bills = await loadBills(env);
    const dueWithinDays = args.dueWithinDays !== undefined ? Number(args.dueWithinDays) : undefined;
    const list = dueWithinDays !== undefined && Number.isFinite(dueWithinDays) ? billsDueWithin(bills, dueWithinDays) : bills;
    return { bills: list, count: list.length };
  }

  if (action === 'create_bill') {
    const parsed = parseBillInput(args);
    if ('error' in parsed) return parsed;
    const bill = await createBill(env, parsed);
    return { ok: true, bill };
  }

  if (action === 'update_bill') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for update_bill' };
    const parsed = parseBillInput(args, true);
    if ('error' in parsed) return parsed;
    const bill = await updateBill(env, id, parsed);
    return bill ? { ok: true, bill } : { error: 'Bill not found' };
  }

  if (action === 'mark_bill_paid') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for mark_bill_paid' };
    const paid = await markBillPaid(env, id, args.paidDate ? String(args.paidDate) : undefined);
    if ('error' in paid) return paid;
    return { ok: true, bill: paid.bill, expense: paid.expense, expenseId: paid.expense.id, nextBill: paid.nextBill ?? null };
  }

  if (action === 'delete_bill') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for delete_bill' };
    const ok = await deleteBill(env, id);
    return ok ? { ok: true, id } : { error: 'Bill not found' };
  }

  if (action === 'get_snapshot') {
    const month = args.month ? String(args.month) : undefined;
    return buildPortfolioSnapshot(env, month);
  }

  if (action === 'list_payees') {
    return { payees: await loadPayees(env), rail: 'melio', bankDetailsHeldByRail: true };
  }

  if (action === 'upsert_payee') {
    if (args.account !== undefined || args.routing !== undefined) {
      return { error: 'Bank details stay with Melio. UML does not store them.' };
    }
    const name = String(args.name ?? args.payee ?? '').trim();
    const purpose = String(args.purpose ?? '').trim();
    if (!name || !purpose) return { error: 'name and purpose are required' };
    const payee = await upsertPayee(env, {
      id: args.id ? String(args.id) : undefined,
      name,
      purpose,
      defaultAmount: args.amount !== undefined ? Number(args.amount) : undefined,
      schedule: args.schedule ? String(args.schedule) : undefined,
    });
    return { ok: true, payee };
  }

  if (action === 'list_payments') {
    const payments = await refreshPaymentQueue(env, args.month ? String(args.month) : undefined);
    return { payments, rail: 'melio' };
  }

  if (action === 'approve_payments') {
    const ids = Array.isArray(args.ids) ? args.ids.map(String) : args.id ? [String(args.id)] : [];
    if (ids.length === 0) return { error: 'id or ids is required' };
    const approved = await approvePayments(env, ids);
    return { ok: true, approved, note: 'Approved in UML. Melio sends ACH after the Melio account is connected.' };
  }

  if (action === 'observe_payment_debit') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required' };
    const paid = await markPaymentDebitObserved(env, id, args.paidDate ? String(args.paidDate) : undefined);
    return 'error' in paid ? paid : { ok: true, payment: paid };
  }

  return { error: `Unknown action: ${action}` };
}

async function handleReservations(
  env: AgentEnv,
  action: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const all = await getAllReservations(env);

  if (action === 'list') {
    if (args.status === 'cancelled') {
      const cancelled = (await getAllReservations(env, { reconciliation: true })).filter((row) => {
        if (row.status !== 'cancelled') return false;
        if (args.propertyId === 'river') {
          if (houseOfStay(row.propertyId) !== 'river') return false;
        } else if (args.propertyId && row.propertyId !== args.propertyId) return false;
        return true;
      });
      return { reservations: cancelled, count: cancelled.length };
    }
    const list = filterReservations(all, {
      propertyId: args.propertyId as PropertyId | undefined,
      when: args.when as 'upcoming' | 'current' | 'past' | 'checkout_today' | undefined,
    });
    return { reservations: list.slice(0, 30), count: list.length };
  }

  if (action === 'get') {
    const id = String(args.id ?? '');
    const r = await findReservationAnyStatus(env, id);
    if (!r) return { error: 'Not found' };
    return { reservation: r.status === 'cancelled' ? r : receivedPayoutView(r) };
  }

  if (action === 'create') {
    /*
     * A create from the agent used to save a confirmed stay with no clash check at all, so it could
     * double-book a house that the human accept path would refuse. The calendar is the authority, so
     * overlapping nights on that house are refused here too.
     */
    const propertyId = args.propertyId as PropertyId;
    const checkIn = String(args.checkIn ?? '');
    const checkOut = String(args.checkOut ?? '');
    const blocks = await loadCalendarBlocks(env).catch(() => []);
    const clash = occupiedNights(
      [
        ...all.map((stay) => ({
          propertyId: stay.propertyId,
          checkIn: stay.checkIn,
          checkOut: stay.checkOut,
          status: stay.status,
        })),
        ...blocks.map((block) => ({
          propertyId: block.propertyId,
          checkIn: block.start,
          checkOut: block.end,
          status: 'blocked',
        })),
      ],
      propertyId,
      checkIn,
      checkOut,
    );
    if (clash.length > 0) {
      return {
        error: `Those nights are already on the calendar at that house: ${clash.slice(0, 5).join(', ')}. Nothing was booked.`,
        refused: true,
        nights: clash,
      };
    }
    const item = await createReservation(env, {
      guestName: String(args.guestName ?? 'Guest'),
      propertyId,
      checkIn,
      checkOut,
      payout: Number(args.payout ?? 0),
      ...(args.expectedPayout !== undefined ? { expectedPayout: Number(args.expectedPayout) } : {}),
      source: String(args.source ?? 'Direct'),
      note: args.note ? String(args.note) : undefined,
      status: 'confirmed',
    });
    return { ok: true, reservation: receivedPayoutView(item) };
  }

  if (action === 'update_status') {
    const unused = ['payout', 'expectedPayout', 'amount', 'note', 'guestName', 'guestEmail', 'guestPhone', 'checkIn', 'checkOut', 'source', 'confirmationCode', 'platform', 'reference']
      .filter((key) => args[key] !== undefined);
    if (unused.length > 0) {
      return {
        error: `update_status only changes status. These fields were not applied: ${unused.join(', ')}. Use action update for booking fields, or record_payout for a verified channel payout.`,
        refused: true,
      };
    }
    if (!args.status) return { error: 'status is required for update_status' };
    if (args.status === 'cancelled' && !args.confirm) {
      return { pendingApproval: true, message: 'Confirm cancellation with confirm:true' };
    }
    const updated = await updateReservationStatus(
      env,
      String(args.id),
      args.status as 'confirmed' | 'cancelled' | 'blocked' | 'pending',
    );
    return updated ? { ok: true, reservation: receivedPayoutView(updated) } : { error: 'Not found' };
  }

  if (action === 'update') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for update' };
    const current = await findReservationAnyStatus(env, id);
    if (!current) return { error: 'Not found' };
    if (args.payout !== undefined && usesChannelPayout(current.source)) {
      return {
        error: 'A channel payout is not set with update. Use manage_reservations action record_payout with id, amount, and optional platform and reference.',
        refused: true,
      };
    }
    const patch: Record<string, unknown> = {};
    if (args.guestName !== undefined) patch.guestName = String(args.guestName);
    if (args.guestEmail !== undefined) patch.guestEmail = String(args.guestEmail);
    if (args.guestPhone !== undefined) patch.guestPhone = String(args.guestPhone);
    if (args.confirmationCode !== undefined) patch.confirmationCode = String(args.confirmationCode);
    if (args.note !== undefined) patch.note = String(args.note);
    if (args.source !== undefined) patch.source = String(args.source);
    if (args.status !== undefined) patch.status = args.status;
    if (args.checkIn !== undefined) patch.checkIn = String(args.checkIn);
    if (args.checkOut !== undefined) patch.checkOut = String(args.checkOut);
    if (args.expectedPayout !== undefined) {
      const expectedPayout = Number(args.expectedPayout);
      if (!Number.isFinite(expectedPayout) || expectedPayout < 0) return { error: 'expectedPayout must be a number ≥ 0' };
      patch.expectedPayout = expectedPayout;
    }
    if (args.payout !== undefined) {
      const payout = Number(args.payout);
      if (!Number.isFinite(payout) || payout < 0) return { error: 'payout must be a number ≥ 0' };
      patch.payout = payout;
    }
    if (Object.keys(patch).length === 0) return { error: 'Nothing to update. Supply guestName, dates, source, status, note, contacts, or a non-channel payout.' };
    const updated = await updateReservation(env, id, patch);
    return updated ? { ok: true, reservation: receivedPayoutView(updated) } : { error: 'Not found' };
  }

  if (action === 'record_payout') {
    const id = String(args.id ?? '').trim();
    const amount = Number(args.amount ?? args.payout);
    const cents = dollarsToCents(amount);
    if (!id) return { error: 'id is required for record_payout' };
    if (cents === undefined) return { error: 'amount is required for record_payout (USD dollars)' };
    const saved = await recordVerifiedPayout(env, {
      reservationId: id,
      amountCents: cents,
      platform: args.platform ? String(args.platform) : args.source ? String(args.source) : undefined,
      reference: args.reference ? String(args.reference) : undefined,
    });
    if (!saved.ok) return { error: saved.error, refused: true, status: saved.status };
    return { ok: true, reservation: saved.stay, unchanged: saved.unchanged === true };
  }

  if (action === 'delete') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for delete' };
    if (args.confirm !== true) {
      return { pendingApproval: true, message: 'Confirm deletion with confirm:true. The audit trail keeps the removal.' };
    }
    const removed = await deleteReservation(env, id);
    return removed ? { ok: true, ...removed } : { error: 'Not found' };
  }

  if (action === 'get_dossier') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for get_dossier' };
    const stay = await findReservationAnyStatus(env, id);
    if (!stay) return { error: 'Not found' };
    const surveys = (await loadSurveys(env)).filter((survey) => survey.reservationId === id);
    const requests = await listStayRequests(env, id);
    const view = stay.status === 'cancelled' ? stay : receivedPayoutView(stay);
    return {
      reservation: view,
      surveys,
      payout: { amount: view.payout, pending: view.channelPayoutPending === true, channelPayout: view.channelPayout ?? null },
      stayRequests: requests.ok ? requests.items : [],
      stayRequestsError: requests.ok ? undefined : requests.reason,
    };
  }

  if (action === 'create_block') {
    const item = await createReservation(env, {
      guestName: args.note ? String(args.note) : 'Blocked',
      propertyId: args.propertyId as PropertyId,
      checkIn: String(args.checkIn),
      checkOut: String(args.checkOut),
      payout: 0,
      source: 'Block',
      status: 'blocked',
      note: args.note ? String(args.note) : undefined,
    });
    return { ok: true, block: item };
  }

  return { error: `Unknown action: ${action}` };
}

async function handleCalendar(
  env: AgentEnv,
  action: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (action === 'list_blocks') {
    const blocks = await loadCalendarBlocks(env);
    const propertyId = args.propertyId as PropertyId | undefined;
    return { blocks: propertyId ? blocks.filter((b) => b.propertyId === propertyId) : blocks };
  }

  if (action === 'create_block') {
    const block = await addCalendarBlock(env, {
      propertyId: args.propertyId as PropertyId,
      start: String(args.start),
      end: String(args.end),
      type: (args.type as 'maintenance' | 'owner' | 'blocked') ?? 'blocked',
      note: args.note ? String(args.note) : undefined,
    });
    return { ok: true, block };
  }

  if (action === 'update_block') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for update_block' };
    const patch: Record<string, unknown> = {};
    if (args.propertyId !== undefined) patch.propertyId = args.propertyId;
    if (args.start !== undefined) patch.start = String(args.start);
    if (args.end !== undefined) patch.end = String(args.end);
    if (args.type !== undefined) patch.type = args.type;
    if (args.note !== undefined) patch.note = String(args.note);
    if (Object.keys(patch).length === 0) return { error: 'Nothing to update on the block' };
    const block = await updateCalendarBlock(env, id, patch);
    return block ? { ok: true, block } : { error: 'Not found' };
  }

  if (action === 'delete_block') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for delete_block' };
    const ok = await deleteCalendarBlock(env, id);
    return ok ? { ok: true, id } : { error: 'Not found' };
  }

  if (action === 'set_ical_feed') {
    const feeds = await loadIcalFeeds(env);
    const propertyId = args.propertyId as PropertyId;
    if (propertyId && args.icalUrl) {
      feeds[propertyId] = String(args.icalUrl);
      await saveIcalFeeds(env, feeds);
    }
    return { ok: true, feeds };
  }

  if (action === 'sync_ical' || action === 'resync_hospitable') {
    const result = await syncIcalAndReservations(env);
    const issues = await checkCalendarDiscrepancies(env);
    return {
      ok: true,
      eventCount: result.events.length,
      fetchedAt: result.fetchedAt,
      reservationSync: result.reservationSync,
      hospitableSync: result.hospitableSync,
      discrepancyCount: issues.length,
      discrepancies: issues,
      report: action === 'resync_hospitable'
        ? `Resynced ${result.events.length} calendar events and Hospitable reservations (${result.hospitableSync.datesCorrected} date corrections, ${result.hospitableSync.created} created). ${issues.length} discrepancies remain.`
        : undefined,
    };
  }

  if (action === 'find_gaps') {
    const reservations = await getAllReservations(env);
    const blocks = await loadCalendarBlocks(env);
    const from = String(args.from ?? new Date().toISOString().slice(0, 10));
    const toDate = new Date(from);
    toDate.setDate(toDate.getDate() + 60);
    const to = String(args.to ?? toDate.toISOString().slice(0, 10));
    const propertyId = (args.propertyId as PropertyId) ?? 'ranch';
    const gaps = findCalendarGaps(reservations, blocks, propertyId, from, to);
    return { propertyId, from, to, gaps };
  }

  if (action === 'check_discrepancies') {
    const issues = await checkCalendarDiscrepancies(env);
    return { count: issues.length, issues };
  }

  return { error: `Unknown action: ${action}` };
}

/**
 * Run a real desk route on the agent's behalf and hand back its answer as a tool result.
 *
 * The alternative — reimplementing accept and decline inside the tool — would let the agent's rules
 * drift from the desk's, and a host would see two different answers to the same request. This way
 * every refusal a person gets, the agent gets too.
 *
 * The desk routes are host-only, so the call carries the host cookie the agent is acting as. Without
 * it every accept would be refused 401, and the tool would look present and do nothing. The cookie is
 * built from the deployment's own password, never from the caller, so the agent gets exactly the
 * host's authority and no more. When no password is set there is no cookie, the route refuses, and
 * that refusal is reported rather than hidden.
 */
async function deskCall(
  route: (context: never) => Response | Promise<Response>,
  env: AgentEnv,
  body: Record<string, unknown>,
  what: 'accept' | 'decline' | 'discard',
): Promise<Record<string, unknown>> {
  const password = typeof (env as { DASHBOARD_PASSWORD?: string }).DASHBOARD_PASSWORD === 'string'
    ? (env as { DASHBOARD_PASSWORD?: string }).DASHBOARD_PASSWORD
    : '';
  const cookie = password ? authCookieHeader(password, 'Strict').split(';')[0]! : '';
  const res = await route({
    request: new Request(`https://internal/api/book/${what}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(body),
    }),
    env,
    params: {},
  } as never);
  const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    return {
      refused: true,
      status: res.status,
      error: String(payload?.error ?? `The ${what} was refused.`),
    };
  }
  // The route's answer is already free of prices on the guest side; the desk side carries them.
  return { ok: true, ...(payload ?? {}) };
}

async function handleOperations(
  env: AgentEnv,
  action: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const config = await loadPropertyConfig(env);

  /*
   * The direct booking desk. The Co-host could create a stay directly but could not see or answer a
   * saved request, which is the job a person actually does here. These three actions reuse the same
   * inbox, accept, and decline code the desk runs on, so the agent cannot do anything a host could
   * not, and every refusal the desk gives applies to it too.
   */
  if (action === 'list_requests') {
    const requests = await kvGet<Array<Record<string, unknown>>>(env, 'booking-requests', []);
    const stays = await getAllReservations(env);
    const blocks = await loadCalendarBlocks(env);
    const spans: StaySpan[] = [
      ...stays.map((stay) => ({
        propertyId: stay.propertyId,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        status: stay.status,
      })),
      ...blocks.map((block) => ({
        propertyId: block.propertyId,
        checkIn: block.start,
        checkOut: block.end,
        status: 'blocked',
      })),
    ];
    const taken: Partial<Record<'ranch' | 'lindon' | 'river', readonly string[]>> = {};
    for (const house of ['river', 'ranch', 'lindon'] as const) {
      taken[house] = occupiedNights(spans, house, denverToday(), '2099-12-31');
    }
    const rows = bookingInbox(requests as never, taken, denverToday());
    const accepted = new Set(
      stays.map((stay) => (stay.note ?? '').match(/Direct request (\S+)\./)?.[1]).filter((id): id is string => Boolean(id)),
    );
    return {
      requests: rows.map((row) => {
        const saved = requests.find((item) => item.id === row.id);
        const payouts = saved
          ? suggestedPayouts({
              propertyId: saved.propertyId as string,
              ...(typeof saved.alsoPropertyId === 'string' ? { alsoPropertyId: saved.alsoPropertyId } : {}),
              checkIn: String(saved.checkIn ?? ''),
              checkOut: String(saved.checkOut ?? ''),
              ...(typeof saved.guests === 'number' ? { guests: saved.guests } : {}),
              ...(typeof saved.children === 'number' ? { children: saved.children } : {}),
            })
          : [];
        return {
          id: row.id,
          line: row.line,
          taken: row.taken,
          accepted: accepted.has(row.id),
          /** What to accept it for. Empty when the stay cannot be priced. */
          payout: payouts.reduce((sum, entry) => sum + entry.hostNet, 0) || null,
          payoutLine: suggestedPayoutLine(payouts),
        };
      }),
    };
  }

  if (action === 'accept_request') {
    /*
     * A payout is required here and is never invented. The request line names one; an agent that has
     * not read it gets a refusal telling it to list the requests first, rather than a booking at zero.
     *
     * Accepting is also the one action here that writes a booking AND emails the guest a confirmation.
     * The desk route sends that mail itself, so a mistake reaches a real person before anyone sees it.
     * The agent therefore has to confirm, the same way a cancellation does: one call to see what would
     * happen, a second to do it.
     *
     * The real desk route does the work, so every refusal it gives a person applies to the agent too:
     * a clashing night, a second accept, a bad payout. The agent cannot do more than a host.
     */
    const requestId = String(args.requestId ?? '').trim();
    const payout = Number(args.payout);
    if (!requestId) return { error: 'Name the request to accept: requestId.' };
    if (!Number.isFinite(payout) || payout <= 0) {
      return {
        error:
          'A host payout above zero is required. Call list_requests first and copy the payout from the request line. Nothing was booked.',
        refused: true,
      };
    }
    if (args.confirm !== true) {
      return {
        pendingApproval: true,
        message:
          'Accepting books the stay and emails the guest a confirmation. Nothing has been done yet. Call again with confirm:true to accept.',
        requestId,
        payout,
      };
    }
    return deskCall(acceptRoute, env, { id: requestId, payout }, 'accept');
  }

  if (action === 'decline_request') {
    /*
     * Declining also emails the guest and lets the hold go, so the dates can be taken by someone else
     * before anyone notices. It gets the same confirm gate as accepting: one call to see what would
     * happen, a second to do it.
     */
    const requestId = String(args.requestId ?? '').trim();
    const reason = String(args.reason ?? '').trim();
    if (!requestId) return { error: 'Name the request to decline: requestId.' };
    if (!isDeclineReason(reason)) {
      return {
        error:
          'Name a reason: dates-taken, too-many-guests, minimum-stay, maintenance, owner-stay, or other.',
        refused: true,
      };
    }
    if (args.confirm !== true) {
      return {
        pendingApproval: true,
        message:
          'Declining emails the guest that the dates are not available and lets the hold go, so another guest can take those nights. Nothing has been done yet. Call again with confirm:true to decline.',
        requestId,
        reason,
      };
    }
    return deskCall(
      declineRoute,
      env,
      { id: requestId, reason, ...(args.notes ? { note: String(args.notes) } : {}) },
      'decline',
    );
  }

  if (action === 'list_tasks') {
    await ensureCheckoutCleaningTasks(env);
    const tasks = await loadOpsTasks(env);
    const propertyId = args.propertyId as PropertyId | undefined;
    /*
     * Saved tasks are not the whole answer. The cleaner's page builds its jobs from the **bookings** —
     * `buildTurnovers` over the reservations — while this tool read only a task store that nothing has
     * ever been written to. Asked who was cleaning the Lindon House on Nov 22 the co-host answered "the
     * cleaning task list is empty", on the same day the cleaner's own page showed a same-day turnover for
     * it. An empty task list is not an empty schedule, so the turnovers are returned beside the tasks and
     * the agent can tell the two apart.
     */
    const stays = await getAllReservations(env);
    const asOf = denverToday();
    const comboStayIds = isRiverComboPropertyId(String(propertyId ?? ''))
      ? new Set(stays.filter((stay) => stay.propertyId === propertyId).map((stay) => stay.id))
      : null;
    const turns = buildTurnovers(stays as never, asOf, 14)
      .filter((turn) => !propertyId || turn.house === propertyId || Boolean(comboStayIds?.has(turn.checkoutStayId)))
      .map((turn) => ({
        house: turn.house,
        checkout: turn.checkout,
        nextCheckIn: turn.nextCheckIn,
        gapNights: turn.gapNights,
        sameDay: turn.gapNights === 0,
        line:
          turn.gapNights === 0
            ? `Same-day turn at ${turn.houseName} on ${turn.checkout}: the next guest arrives that afternoon, so finish before 4:00 PM.`
            : `${turn.houseName} checks out ${turn.checkout}${turn.nextCheckIn ? `; next arrival ${turn.nextCheckIn} (${turn.gapNights} empty ${turn.gapNights === 1 ? 'night' : 'nights'})` : '; no next booking yet'}.`,
      }));
    return {
      tasks: (propertyId
        ? tasks.filter((t) =>
            propertyId === 'river'
              ? houseOfStay(t.propertyId) === 'river'
              : t.propertyId === propertyId,
          )
        : tasks
      ).map((task) => ({
        ...task,
        assignee: task.assignee ?? null,
        status: task.status,
        paymentStatus: task.paymentStatus ?? 'unpaid',
      })),
      turnovers: turns,
      note:
        turns.length > 0 && tasks.length === 0
          ? 'No saved cleaning task has been created, but the bookings above produce turnovers. The schedule is not empty.'
          : undefined,
    };
  }

  if (action === 'create_cleaning_task') {
    const task = await createOpsTask(env, {
      propertyId: args.propertyId as PropertyId,
      reservationId: args.reservationId ? String(args.reservationId) : undefined,
      dueDate: String(args.dueDate ?? new Date().toISOString().slice(0, 10)),
      type: 'cleaning',
      notes: args.notes ? String(args.notes) : undefined,
    });
    return { ok: true, task };
  }

  if (action === 'update_task') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for update_task' };
    const patch: Record<string, unknown> = {};
    if (args.dueDate !== undefined) patch.dueDate = String(args.dueDate);
    if (args.assignee !== undefined) patch.assignee = String(args.assignee);
    if (args.notes !== undefined) patch.notes = String(args.notes);
    if (args.taskStatus !== undefined) patch.status = args.taskStatus;
    if (args.paymentStatus !== undefined) patch.paymentStatus = args.paymentStatus;
    if (args.propertyId !== undefined) patch.propertyId = args.propertyId;
    if (Object.keys(patch).length === 0) return { error: 'Nothing to update on the task' };
    const task = await updateOpsTask(env, id, patch);
    return task ? { ok: true, task } : { error: 'Not found' };
  }

  if (action === 'cancel_task') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required for cancel_task' };
    const task = await updateOpsTask(env, id, { status: 'cancelled' });
    return task ? { ok: true, task } : { error: 'Not found' };
  }

  if (action === 'draft_guest_message') {
    const propertyId = args.propertyId as PropertyId;
    const name = propertyName(propertyId);
    const body = draftGuestCheckInMessage(
      String(args.guestName ?? 'Guest'),
      name,
      String(args.checkIn ?? ''),
      config[propertyId],
      args.lockCode ? String(args.lockCode) : '****',
    );
    const draft = await createEmailDraft(env, {
      subject: `Check-in info — ${name}`,
      body,
    });
    return { ok: true, draft, message: body };
  }

  if (action === 'notify_cleaner') {
    await ensureCheckoutCleaningTasks(env);
    const tasks = await loadOpsTasks(env);
    const taskId = args.id ? String(args.id) : '';
    const task = taskId
      ? tasks.find((row) => row.id === taskId)
      : tasks.find((row) => row.propertyId === args.propertyId && row.dueDate === String(args.dueDate ?? '') && row.type === 'cleaning');
    if (task) {
      const notice = await notifyCleanerForTask(env, task);
      return { ok: true, ...notice, notification: notice.body };
    }
    const propertyId = args.propertyId as PropertyId;
    const body = draftCleanerNotification(
      stayPropertyName(propertyId),
      String(args.dueDate ?? new Date().toISOString().slice(0, 10)),
      config[propertyId] ?? config.river,
    );
    const draft = await createEmailDraft(env, {
      subject: `Cleaning turnover — ${stayPropertyName(propertyId)}`,
      body,
    });
    return { ok: true, draft, notification: body };
  }

  if (action === 'accept_cleaning' || action === 'decline_cleaning') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required' };
    const task = await setCleanerAssignment(env, id, action === 'accept_cleaning' ? 'accepted' : 'declined');
    return task ? { ok: true, task } : { error: 'Not found' };
  }

  if (action === 'complete_cleaning') {
    const id = String(args.id ?? '').trim();
    if (!id) return { error: 'id is required' };
    const done = await completeCleaningTask(env, id);
    return 'error' in done ? done : { ok: true, ...done };
  }

  if (action === 'dismiss_request') {
    const requestId = String(args.requestId ?? args.id ?? '').trim();
    if (!requestId) return { error: 'requestId is required' };
    return deskCall(discardRoute, env, { id: requestId }, 'discard');
  }

  return { error: `Unknown action: ${action}` };
}

async function handleGmail(
  env: AgentEnv,
  action: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (action === 'status') {
    const tokens = await loadGmailTokens(env);
    return { connected: Boolean(tokens?.email), email: tokens?.email ?? null };
  }

  if (action === 'search') {
    const messages = await gmailSearch(env, String(args.query ?? ''), 5);
    return { messages };
  }

  if (action === 'draft_reply') {
    const result = await gmailCreateDraft(
      env,
      String(args.to ?? ''),
      String(args.subject ?? 'Reply'),
      String(args.body ?? ''),
    );
    return result;
  }

  return { error: `Unknown action: ${action}` };
}

async function handlePricing(
  env: AgentEnv,
  action: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (action === 'market_overview' || action === 'pricing_run' || action === 'top_comps' || action === 'pin_comp' || action === 'set_guardrails' || action === 'pause_house' || action === 'opportunities') {
    const house = args.propertyId === 'ranch' || args.propertyId === 'lindon' || args.propertyId === 'river' ? args.propertyId : 'river';
    if (action === 'market_overview') {
      return { targets: { river: 85, ranch: 70, lindon: 55 }, send: false, source: 'The engine owns the base. This does not send a rate.' };
    }
    if (action === 'top_comps') {
      const loaded = loadComps({ house });
      return { ...loaded, picked: pickTop(loaded.comps, { houseSleeps: house === 'lindon' ? 12 : 20 }), send: false };
    }
    if (action === 'pin_comp' || action === 'pause_house' || action === 'set_guardrails') {
      return {
        ok: false,
        saved: false,
        send: false,
        error: 'That setting is not stored from this tool. Nothing was written, and nothing was sent.',
      };
    }
    if (action === 'opportunities') {
      return {
        opportunities: opportunities({ ours: ['wifi'], comps: [['wifi', 'hot tub'], ['hot tub'], ['hot tub']] }),
        send: false,
      };
    }
    return {
      send: false,
      decision: guardNight({
        house,
        date: String(args.date ?? '2026-12-08'),
        ourGuest: Number(args.nightlyRate ?? 179),
        compRates: [400, 420, 450],
        floorGuest: 51,
        ceilingGuest: 4000,
        booked: false,
        closed: false,
        holiday: false,
        paused: false,
        killSwitch: false,
        nights: house === 'river' ? 2 : 1,
      }),
    };
  }

  if (action === 'list_comp_set') {
    return { comps: await loadCompSet(env) };
  }

  if (action === 'add_comp') {
    /*
     * A comp is only usable when it names a house and carries the two facts the band compares:
     * how many it sleeps and how far it sits. This handler used to pass only the URL and a label,
     * so every comp the agent added was house-less and had no size or distance — it could never
     * enter a band, and a house-less comp also used to count for every house. Refusing here means
     * the agent is told what is missing instead of quietly saving a comp that prices nothing.
     */
    const propertyId = String(args.propertyId ?? '');
    if (!isCompHouse(propertyId)) {
      return { ok: false, error: 'Choose the house this comp competes with: ranch, lindon, river, or both.' };
    }
    const sleeps = Number(args.sleeps);
    const distanceMi = Number(args.distanceMi);
    if (!Number.isInteger(sleeps) || sleeps < 1) {
      return { ok: false, error: 'Say how many guests the comp sleeps. The rate band cannot use it without that.' };
    }
    if (!Number.isFinite(distanceMi) || distanceMi < 0) {
      return { ok: false, error: 'Say how many miles the comp sits from our house.' };
    }
    const comp = await addCompListing(env, {
      platform: args.platform === 'vrbo' ? 'vrbo' : 'airbnb',
      url: String(args.url),
      label: String(args.label ?? 'Comp'),
      propertyId,
      sleeps,
      distanceMi,
      ...(args.area ? { area: String(args.area) } : {}),
    });
    return { ok: true, comp };
  }

  if (action === 'refresh_comp_prices') {
    const result = await refreshCompPrices(env, env.GEMINI_API_KEY);
    await runPricingAlertCheck(env);
    return result;
  }

  if (action === 'compare_market') {
    const propertyId = args.propertyId as PropertyId;
    const from = String(args.from ?? new Date().toISOString().slice(0, 10));
    const toDate = new Date(from);
    toDate.setDate(toDate.getDate() + 14);
    const to = String(args.to ?? toDate.toISOString().slice(0, 10));
    return compareMarket(env, propertyId, from, to);
  }

  if (action === 'get_pricing_alerts') {
    const alerts = (await loadPricingAlerts(env)).filter((a) => !a.dismissed);
    return { alerts };
  }

  if (action === 'record_manual_snapshot') {
    const snap = await addPriceSnapshot(env, {
      compId: String(args.compId),
      date: String(args.date ?? new Date().toISOString().slice(0, 10)),
      nightlyRate: Number(args.nightlyRate),
      source: 'manual',
    });
    return { ok: true, snapshot: snap };
  }

  if (action === 'suggest_rate_adjustment') {
    const propertyId = (args.propertyId as PropertyId) || 'ranch';
    try {
      return await suggestRateAdjustment(
        env,
        propertyId,
        args.from ? String(args.from) : undefined,
        args.to ? String(args.to) : undefined,
      );
    } catch (err) {
      /*
       * A paused KV read used to reach the model as a thrown error, so a host asking "what should I charge for
       * this night" got a stack trace instead of an answer. Every other tool here refuses with a named reason and
       * the co-host can say it out loud; this one now matches. It never falls back to a made-up price.
       */
      if (storageReadPaused(err)) {
        return {
          error:
            'Saved prices, comps, and bookings could not be read just now, so no rate is suggested. Nothing was written over them. Try again shortly.',
          refused: true,
        };
      }
      throw err;
    }
  }

  if (action === 'yield_plan') {
    const days = Math.min(365, Math.max(14, Number(args.days) || 90));
    return annotateYieldPlan(env, await buildYieldPlan(env, days));
  }

  if (action === 'get_rates') {
    const rates = await loadBaseNightlyRates(env);
    const propertyId = typeof args.propertyId === 'string' && isStayPropertyId(args.propertyId) ? args.propertyId : undefined;
    return { rates: propertyId ? { [propertyId]: rates[propertyId] ?? {} } : rates };
  }

  if (action === 'set_rates') {
    const propertyId = typeof args.propertyId === 'string' && isStayPropertyId(args.propertyId) ? args.propertyId : '';
    const from = String(args.from ?? '');
    const to = String(args.to ?? '');
    const nightlyRate = Number(args.nightlyRate);
    if (!propertyId) return { error: 'propertyId must be ranch, lindon, river, river-main, river-wing, river-suite, river-main-wing, river-main-suite, or river-wing-suite' };
    if (!isRealDay(from) || !isRealDay(to) || to < from) return { error: 'from and to must be real days, and to must be on or after from' };
    if (!Number.isFinite(nightlyRate) || nightlyRate <= 0) return { error: 'nightlyRate must be a host-net dollar amount above zero' };
    const overrides = args.overrides && typeof args.overrides === 'object' && !Array.isArray(args.overrides)
      ? args.overrides as Record<string, unknown>
      : {};
    const rates = await loadBaseNightlyRates(env);
    const house = { ...(rates[propertyId] ?? {}) };
    const set: Array<{ date: string; nightlyRate: number }> = [];
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const override = Number(overrides[day]);
      const rate = Number.isFinite(override) && override > 0 ? override : nightlyRate;
      house[day] = rate;
      set.push({ date: day, nightlyRate: rate });
      if (set.length > 366) return { error: 'set_rates covers at most 366 nights' };
    }
    rates[propertyId] = house;
    await saveBaseNightlyRates(env, rates);
    const airbnb = set.map((night) => ({ date: night.date, rate: Math.ceil(night.nightlyRate / AIRBNB_KEEP) }));
    const vrbo = set.map((night) => ({ date: night.date, rate: Math.ceil(night.nightlyRate / VRBO_KEEP) }));
    const pushed = await pushHostNetCalendar(
      env as never,
      set.map((night) => ({ listing: propertyId, date: night.date, rate: night.nightlyRate })),
    );
    return {
      ok: true,
      propertyId,
      from,
      to,
      set,
      channels: { airbnb, vrbo, rule: 'Airbnb list = host-net ÷ 0.845, Vrbo list = host-net ÷ 0.92, both rounded up.' },
      hospitable: pushed,
      note: pushed.ok
        ? 'Host-net base rates saved and pushed to the Hospitable calendar. Channels gross these up.'
        : `Host-net base rates saved. Hospitable push: ${pushed.line}`,
    };
  }

  if (action === 'dismiss_alert' && args.id) {
    await dismissPricingAlert(env, String(args.id));
    return { ok: true };
  }

  return { error: `Unknown action: ${action}` };
}

async function handleSmartHome(
  env: AgentEnv,
  actor: WorkOwner,
  action: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const propertyId = typeof args.propertyId === 'string' && ['river', 'ranch', 'lindon'].includes(args.propertyId)
    ? (args.propertyId as 'river' | 'ranch' | 'lindon')
    : undefined;

  if (action === 'list_audit') {
    const audit = await listSmartAudit(env, 40);
    return { ok: true, count: audit.length, audit, summary: `${audit.length} smart home events` };
  }

  if (action === 'run_scene') {
    if (!propertyId || typeof args.sceneId !== 'string') {
      return { ok: false, error: 'Provide propertyId (river|ranch|lindon) and sceneId.' };
    }
    const unitScope = typeof args.unitScope === 'string' ? (args.unitScope as RiverUnitScope) : undefined;
    const result = await runPropertyScene(env, propertyId, args.sceneId as SceneId, {
      actor: actor === 'muse' ? 'muse' : actor === 'amanda' ? 'amanda' : 'host',
      unitScope,
      dryRun: args.dryRun === true,
    });
    return { ...result, summary: result.status };
  }

  if (action === 'run_command') {
    if (typeof args.deviceId !== 'string' || typeof args.commandAction !== 'string') {
      return { ok: false, error: 'Provide deviceId and commandAction.' };
    }
    const result = await executeSmartCommand(
      env,
      {
        deviceId: args.deviceId,
        action: args.commandAction as SmartAction,
        ...(typeof args.targetF === 'number' ? { targetF: args.targetF } : {}),
        ...(typeof args.mode === 'string' ? { mode: args.mode as HvacMode } : {}),
        ...(typeof args.brightness === 'number' ? { brightness: args.brightness } : {}),
        ...(args.dryRun === true ? { dryRun: true } : {}),
      },
      { actor: actor === 'muse' ? 'muse' : actor === 'amanda' ? 'amanda' : 'host' },
    );
    return { ...result, summary: result.status };
  }

  const all = await seedDefaultDevicesIfEmpty(env);
  const filtered = propertyId ? all.filter((d) => d.propertyId === propertyId) : all;
  const targets: Array<'river' | 'ranch' | 'lindon'> = propertyId ? [propertyId] : ['river', 'ranch', 'lindon'];
  const stateGroups = await Promise.all(targets.map((pid) => readPropertyStates(env, pid)));
  const states = stateGroups.flat();
  const summaries = summarizeDevices(all, states);
  const providers = providerConnectivity(env);
  return {
    ok: true,
    devices: filtered,
    states,
    summaries,
    providers,
    summary: `${filtered.length} smart devices loaded`,
  };
}

async function handleConciergeBudgets(
  env: AgentEnv,
  actor: WorkOwner,
  action: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (action === 'save_policy') {
    if (typeof args.propertyId !== 'string' || typeof args.stayCapCents !== 'number' || typeof args.perOrderCapCents !== 'number') {
      return { ok: false, error: 'Provide propertyId, stayCapCents, and perOrderCapCents.' };
    }
    const saved = await savePropertyBudgetPolicy(env, {
      propertyId: args.propertyId as 'ranch' | 'lindon' | 'river',
      stayCapCents: args.stayCapCents,
      perOrderCapCents: args.perOrderCapCents,
      merchants: (args.merchants as Partial<Record<ConciergeMerchant, boolean>>) ?? undefined,
      updatedBy: actor,
    });
    return saved.ok ? { ...saved, summary: `Saved concierge policy for ${args.propertyId}` } : { ...saved };
  }

  if (action === 'set_stay_override') {
    if (typeof args.stayKey !== 'string' || typeof args.propertyId !== 'string') {
      return { ok: false, error: 'Provide stayKey and propertyId.' };
    }
    const saved = await setStayBudgetOverride(env, {
      stayKey: args.stayKey,
      propertyId: args.propertyId as 'ranch' | 'lindon' | 'river',
      ...(typeof args.stayCapCents === 'number' ? { stayCapCents: args.stayCapCents } : {}),
      ...(typeof args.perOrderCapCents === 'number' ? { perOrderCapCents: args.perOrderCapCents } : {}),
      ...(typeof args.paused === 'boolean' ? { paused: args.paused } : {}),
      ...(args.merchants && typeof args.merchants === 'object'
        ? { merchants: args.merchants as Partial<Record<ConciergeMerchant, boolean>> }
        : {}),
      updatedBy: actor,
    });
    return saved.ok ? { ...saved, summary: `Updated stay budget override for ${args.stayKey}` } : { ...saved };
  }

  if (action === 'mark_fulfilled' && typeof args.orderId === 'string') {
    const res = await noteOrderFulfilled(env, args.orderId);
    return res.ok ? { ...res, summary: `Marked order ${args.orderId} fulfilled` } : { ...res };
  }

  if (action === 'refund_order' && typeof args.orderId === 'string') {
    const res = await refundConciergeOrder(env, {
      orderId: args.orderId,
      ...(typeof args.reason === 'string' ? { note: args.reason } : {}),
    });
    return res.ok ? { ...res, summary: `Refunded order ${args.orderId}` } : { ...res };
  }

  const config = await loadBudgetConfig(env);
  const ledger = await listConciergeOrders(env, {});
  const summary = summarizeConciergeSpend(ledger);
  return {
    ok: true,
    policies: Object.values(config.properties),
    overrides: Object.values(config.stays),
    cardRail: cardRailStatus(env),
    ledger: ledger.slice(0, 50),
    spendSummary: summary,
    summary: `${ledger.length} concierge orders tracked`,
  };
}
