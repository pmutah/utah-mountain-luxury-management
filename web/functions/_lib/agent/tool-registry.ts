import type { GeminiFunctionDeclaration } from './gemini-agent';

export const AGENT_TOOLS: GeminiFunctionDeclaration[] = [
  {
    name: 'manage_finances',
    description:
      'Log expenses, list expenses, get a profit/revenue summary, prepare a Schedule E / §469 / 1099-NEC tax summary, simulate engineering cost-segregation & bonus depreciation, or reconcile pasted bank/card statement lines against logged bills. **This is the tool for any money, accounting, or tax question about a house** — revenue, costs, profit, the 20% management fee, owner share, Schedule E lines, the §469 7-day stay test, 1099-NEC vendor candidates, cost-segregation, or statement reconciliation. get_profit_summary answers P&L and partner shares; get_partner_contributions is construction only.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'log_expense',
            'list_expenses',
            'update_expense',
            'delete_expense',
            'attach_receipt',
            'get_profit_summary',
            'get_partner_contributions',
            'get_tax_packet',
            'simulate_cost_seg',
            'reconcile_statement',
          ],
        },
        id: { type: 'string', description: 'Expense id for update_expense, delete_expense, or attach_receipt' },
        propertyId: { type: 'string', enum: ['ranch', 'lindon', 'river', 'construction', 'household'] },
        month: { type: 'string', description: 'YYYY-MM for log/list' },
        startMonth: { type: 'string', description: 'YYYY-MM range start for profit summary' },
        endMonth: { type: 'string', description: 'YYYY-MM range end for profit summary' },
        year: { type: 'number', description: 'Tax year for get_tax_packet (default 2026; <=2025 is locked to filed Ben Campbell return)' },
        grossBasisUsd: { type: 'number', description: 'Total build/property basis in USD for simulate_cost_seg (defaults to logged River build spend when omitted)' },
        landValuePct: { type: 'number', description: 'Non-depreciable land fraction 0..0.5 for simulate_cost_seg (default 0.18)' },
        costSegProfile: { type: 'string', enum: ['conservative', 'luxury-lodge', 'high-amenity'], description: 'Engineering cost-segregation profile' },
        bonusRate: { type: 'number', description: 'IRC §168(k) bonus depreciation fraction: 1, 0.8, 0.6, 0.4, or 0 (default 1)' },
        placedInServiceMonth: { type: 'number', description: 'Month placed in service 1..12 (default 11 for Nov River opening)' },
        marginalFedRate: { type: 'number', description: 'Federal marginal bracket e.g. 0.32 or 0.37 (default 0.32)' },
        ownershipShare: { type: 'number', description: '1 for sole ownership or 0.5 for 50/50 partner share (default 0.5)' },
        statementText: { type: 'string', description: 'Pasted CSV or tab-separated bank/card statement lines for reconcile_statement' },
        amount: { type: 'number' },
        category: { type: 'string' },
        vendor: { type: 'string' },
        note: { type: 'string', description: 'What the expense was (required for a useful manual log)' },
        stage: {
          type: 'string',
          description: 'Construction phase for construction expenses (e.g. Framing, Permits).',
        },
        paidBy: {
          type: 'string',
          enum: ['brandon', 'todd'],
          description:
            'Who fronted the bill. brandon = Brandon & Stephanie. todd = Todd. Use on the construction project.',
        },
        receiptBase64: { type: 'string', description: 'Base64 receipt or photo for attach_receipt' },
        receiptMimeType: { type: 'string', description: 'MIME type for attach_receipt, e.g. image/jpeg or application/pdf' },
      },
      required: ['action'],
    },
  },
  {
    name: 'manage_reservations',
    description:
      'List, get, create, update, record a verified payout, delete, or read the guest dossier. A create is refused when those nights are already on that house\'s calendar. update_status changes status only — payout and other fields must use update or record_payout, and unused fields error. record_payout writes a verified Airbnb/Vrbo payout, stores provenance, and clears channelPayoutPending. get_dossier returns the stay, surveys, payout history, and stay requests.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'get', 'create', 'update', 'update_status', 'record_payout', 'delete', 'get_dossier', 'create_block'],
        },
        id: { type: 'string' },
        propertyId: { type: 'string', enum: ['ranch', 'lindon', 'river'] },
        when: { type: 'string', enum: ['upcoming', 'current', 'past', 'checkout_today'] },
        guestName: { type: 'string' },
        guestEmail: { type: 'string' },
        guestPhone: { type: 'string' },
        confirmationCode: { type: 'string' },
        checkIn: { type: 'string' },
        checkOut: { type: 'string' },
        payout: { type: 'number' },
        amount: { type: 'number', description: 'Verified payout in USD for record_payout' },
        platform: { type: 'string', enum: ['airbnb', 'vrbo'] },
        reference: { type: 'string', description: 'External payout id or host reference' },
        source: { type: 'string' },
        status: { type: 'string', enum: ['confirmed', 'cancelled', 'blocked', 'pending'] },
        note: { type: 'string' },
        confirm: { type: 'boolean' },
      },
      required: ['action'],
    },
  },
  {
    name: 'manage_calendar',
    description:
      'Calendar blocks, Hospitable iCal sync (imports VRBO/Airbnb/Booking.com into reservations), find gaps, check discrepancies. resync_hospitable forces a reservation resync and returns the report.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list_blocks', 'create_block', 'update_block', 'delete_block', 'sync_ical', 'resync_hospitable', 'find_gaps', 'check_discrepancies', 'set_ical_feed'],
        },
        id: { type: 'string', description: 'Calendar block id for update_block or delete_block' },
        propertyId: { type: 'string', enum: ['ranch', 'lindon', 'river'] },
        start: { type: 'string' },
        end: { type: 'string' },
        type: { type: 'string', enum: ['maintenance', 'owner', 'blocked'] },
        note: { type: 'string' },
        icalUrl: { type: 'string' },
        from: { type: 'string' },
        to: { type: 'string' },
      },
      required: ['action'],
    },
  },
  {
    name: 'manage_operations',
    description:
      'Cleaning tasks, guest messages, cleaner notifications, and the direct booking desk: list the saved requests, and accept or decline one. Accepting a request needs a host payout, which the request line names.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'create_cleaning_task',
            'list_tasks',
            'update_task',
            'cancel_task',
            'draft_guest_message',
            'notify_cleaner',
            'list_requests',
            'accept_request',
            'decline_request',
          ],
        },
        id: { type: 'string', description: 'Task id for update_task or cancel_task' },
        propertyId: { type: 'string', enum: ['ranch', 'lindon', 'river'] },
        reservationId: { type: 'string' },
        dueDate: { type: 'string' },
        assignee: { type: 'string' },
        paymentStatus: { type: 'string', enum: ['unpaid', 'paid', 'waived'] },
        taskStatus: { type: 'string', enum: ['pending', 'done', 'cancelled'] },
        guestName: { type: 'string' },
        checkIn: { type: 'string' },
        lockCode: { type: 'string' },
        notes: { type: 'string' },
        /** The request to accept or decline. */
        requestId: { type: 'string' },
        /** The host payout to record when accepting. Copy it from the request line. */
        payout: { type: 'number' },
        /** Required to accept: true. Without it the agent is told what would happen and nothing runs. */
        confirm: { type: 'boolean' },
        /** One of the decline reasons, when declining. */
        reason: {
          type: 'string',
          enum: ['dates-taken', 'too-many-guests', 'minimum-stay', 'maintenance', 'owner-stay', 'other'],
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'gmail_service',
    description:
      'Search the connected pmutah@gmail.com mailbox, including Airbnb login codes, or draft a reply. Search returns subject and snippet. A property gallery link goes in the body of draft_reply. Take the URL from property_share_links. Do not invent one.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['search', 'draft_reply', 'status'] },
        query: { type: 'string' },
        to: { type: 'string' },
        subject: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['action'],
    },
  },
  {
    name: 'manage_pricing',
    description:
      'Yield pricing. yield_plan is the daily to-do list for all three houses. suggest_rate_adjustment prices one house and date range. The rate engine owns the base: market_overview, top_comps, pricing_run, and opportunities preview and do not send. pin_comp, pause_house, and set_guardrails do not save. Do not lower the base. Do not set anything in Hospitable.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'list_comp_set',
            'add_comp',
            'refresh_comp_prices',
            'compare_market',
            'get_pricing_alerts',
            'record_manual_snapshot',
            'suggest_rate_adjustment',
            'yield_plan',
            'market_overview',
            'top_comps',
            'pin_comp',
            'pricing_run',
            'set_guardrails',
            'pause_house',
            'opportunities',
            'set_rates',
            'get_rates',
          ],
        },
        days: { type: 'number', description: 'yield_plan horizon in days (default 90)' },
        /**
         * The house. One field for the whole tool: it is the house to price, and for add_comp it is
         * the house the comp competes with. A comp with no house sets no band, so add_comp requires it.
         */
        propertyId: {
          type: 'string',
          enum: ['ranch', 'lindon', 'river', 'both'],
          description:
            'The house. For add_comp this is the house the comp competes with and is required; use both for a house that competes with the Ranch and River together.',
        },
        platform: { type: 'string', enum: ['airbnb', 'vrbo'] },
        url: { type: 'string' },
        label: { type: 'string' },
        /** How many the listing sleeps. The band cannot compare a comp without it. */
        sleeps: { type: 'number', description: 'How many guests the listing sleeps. Required for add_comp.' },
        /** Miles from our house. The band cannot compare a comp without it. */
        distanceMi: { type: 'number', description: 'Miles from our house. Required for add_comp.' },
        area: { type: 'string', description: 'Neighbourhood or town the listing is in.' },
        compId: { type: 'string' },
        date: { type: 'string' },
        nightlyRate: { type: 'number', description: 'Host-net nightly base rate for set_rates. Channels gross this up.' },
        from: { type: 'string' },
        to: { type: 'string' },
        overrides: { type: 'object', description: 'Optional per-day host-net overrides keyed by YYYY-MM-DD', properties: {} },
      },
      required: ['action'],
    },
  },
  {
    name: 'shared_work',
    description:
      'The job list Muse, Amanda, and the co-host share. list before you start. If the job is done, or another agent claimed it in the last 3 hours, stop and tell Brandon who has it. claim before you start. done when you finish, with what you did. Do not repeat their work.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'claim', 'done', 'release'] },
        key: {
          type: 'string',
          description:
            'Stable id both agents would pick. Yield moves use the workKey on the plan, like yield:lindon:2026-09-22:2026-09-24. An inquiry is inquiry:guest-name.',
        },
        title: { type: 'string', description: 'One line saying what the job is. Required when claiming.' },
        result: {
          type: 'string',
          description: 'What you did, with house, dates, prices, and time. Required when marking done.',
        },
        sinceDays: { type: 'number', description: 'list: how many days of finished jobs to return (default 14)' },
      },
      required: ['action'],
    },
  },
  {
    name: 'property_share_links',
    description:
      'The live gallery link for The River House, The Ranch House, and The Lindon House. Returns the exact URL to send a guest. Do not invent a slug. utahmountainluxury.com does not serve these pages. To email one, draft it with gmail_service action draft_reply and put this URL in the body.',
    parameters: {
      type: 'object',
      properties: {
        house: { type: 'string', enum: ['river', 'ranch', 'lindon'], description: 'Omit to list every house.' },
      },
    },
  },
  {
    name: 'site_governance',
    description:
      'Absolute end-to-end site control and builder governance for Muse and Amanda across UtahMountainLuxury.com with zero exceptions. Inspect current live site state, review/approve/override/disable/roll back any Grok 4.7 worker module before storefront integration, redirect/pause/reprioritize the autonomous build loop queue, edit live website content/banners/house copy, change design theme/season/accent tokens, update booking rules & pricing policy, roll back to any prior revision, or trigger a live deployment immediately without extra confirmation.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'get_state',
            'site_status',
            'review_module',
            'toggle_feature',
            'set_gate_mode',
            'set_loop_control',
            'manage_worker_queue',
            'update_content',
            'update_design',
            'update_booking_rules',
            'update_pricing_policy',
            'list_history',
            'rollback',
            'trigger_deploy',
          ],
        },
        moduleId: { type: 'string', description: 'Governed module id (e.g. spatial-3d-tour, savings-waterfall, destination-seo-hubs-cutover)' },
        decision: {
          type: 'string',
          enum: ['approved', 'live', 'changes_requested', 'overridden', 'rolled_back', 'disabled', 'pending_review', 'building'],
        },
        enabled: { type: 'boolean', description: 'For toggle_feature: turn feature live on or off instantly' },
        liveEnabled: { type: 'boolean' },
        note: { type: 'string' },
        overrideInstructions: { type: 'string' },
        gateMode: { type: 'string', enum: ['muse_amanda_required', 'auto_with_veto'] },
        status: { type: 'string', enum: ['active', 'paused', 'throttled'] },
        intensity: { type: 'string', enum: ['xhigh', 'high', 'standard'] },
        maxConcurrentWorkers: { type: 'number' },
        autoReplenish: { type: 'boolean' },
        focusDirective: { type: 'string' },
        op: { type: 'string', enum: ['list', 'add', 'reprioritize', 'redirect', 'pause', 'resume', 'cancel', 'complete'] },
        taskId: { type: 'string' },
        title: { type: 'string' },
        wave: { type: 'number' },
        priority: { type: 'number' },
        instructions: { type: 'string' },
        house: { type: 'string', enum: ['river', 'ranch', 'lindon'] },
        heroEyebrow: { type: 'string' },
        heroHeadline: { type: 'string' },
        heroSubtitle: { type: 'string' },
        primaryCtaLabel: { type: 'string' },
        headline: { type: 'string' },
        summary: { type: 'string' },
        badge: { type: 'string' },
        notice: { type: 'string' },
        announcementBanner: { type: 'object', properties: {} },
        defaultTheme: { type: 'string', enum: ['alpine', 'snow'] },
        defaultSeason: { type: 'string', enum: ['auto', 'winter', 'spring', 'summer', 'fall'] },
        goldAccent: { type: 'string' },
        glacierAccent: { type: 'string' },
        cinematicMotionEnabled: { type: 'boolean' },
        ambientSoundAvailable: { type: 'boolean' },
        holdWindowMinutes: { type: 'number' },
        minNights: { type: 'number' },
        checkInTime: { type: 'string' },
        checkOutTime: { type: 'string' },
        petsAllowed: { type: 'boolean' },
        eventsNote: { type: 'string' },
        promoBannerLabel: { type: 'string' },
        directBookingPromoEnabled: { type: 'boolean' },
        directPromoPct: { type: 'number' },
        dynamicPricingMode: { type: 'string', enum: ['shadow', 'approved-only', 'paused'] },
        revision: { type: 'number', description: 'Optional revision number for rollback (defaults to immediate prior snapshot)' },
        reason: { type: 'string', description: 'Reason for rollback or deployment' },
      },
      required: ['action'],
    },
  },
  {
    name: 'smart_home_control',
    description:
      'Unified smart home control across Seam, Home Assistant, SmartThings, and Tuya for River House (Main Lodge, Rec Wing, Garage Suite), Ranch House, and Lindon House. List devices, inspect live states & connectivity, execute safe device commands (lock/unlock, thermostat, light brightness, sauna/hot tub), or trigger whole-property STR scenes (Pre-Arrival Warmup, Welcome Home, Night Lockup, Turnover Reset, Energy Saver).',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list_devices', 'run_command', 'run_scene', 'list_audit'],
        },
        propertyId: { type: 'string', enum: ['river', 'ranch', 'lindon'] },
        unitScope: { type: 'string', enum: ['whole', 'main', 'rec', 'garage'] },
        deviceId: { type: 'string' },
        commandAction: {
          type: 'string',
          enum: ['lock', 'unlock', 'set_temp', 'set_mode', 'turn_on', 'turn_off', 'set_brightness', 'set_spa_temp'],
        },
        sceneId: {
          type: 'string',
          enum: ['pre_arrival_warmup', 'welcome_home', 'night_lockup', 'turnover_reset', 'energy_saver'],
        },
        targetF: { type: 'number' },
        mode: { type: 'string', enum: ['heat', 'cool', 'auto', 'off'] },
        brightness: { type: 'number' },
        dryRun: { type: 'boolean' },
      },
      required: ['action'],
    },
  },
  {
    name: 'concierge_budget_control',
    description:
      'Manage Butler Nora managed-budget purchasing policies across all three properties and individual stays. View policies, spend summary, and order ledger; set per-stay and per-order spending caps and merchant allowlists (Amazon, Walmart, Uber Eats, Utah local grocery); apply stay overrides or instant pause; mark orders fulfilled or issue refunds.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['get_overview', 'save_policy', 'set_stay_override', 'mark_fulfilled', 'refund_order'],
        },
        propertyId: { type: 'string', enum: ['river', 'ranch', 'lindon'] },
        stayKey: { type: 'string' },
        stayCapCents: { type: 'number' },
        perOrderCapCents: { type: 'number' },
        paused: { type: 'boolean' },
        merchants: { type: 'object', properties: {} },
        orderId: { type: 'string' },
        reason: { type: 'string' },
      },
      required: ['action'],
    },
  },
];
