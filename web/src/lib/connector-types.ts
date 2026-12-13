/**
 * Configuration for an outside app. Nothing in this file is a live credential.
 *
 * `ConnectorConfig` is the shape the dashboard and the bots are allowed to see.
 * Raw API keys, tokens, client secrets, and webhook secrets live in a separate
 * store and are never copied onto this object.
 */

export type ConnectorCategory =
  | 'smart_home'
  | 'booking_channel'
  | 'payment'
  | 'delivery'
  | 'messaging'
  | 'calendar'
  | 'crm'
  | 'analytics'
  | 'custom';

export type ConnectorAuthType = 'none' | 'api_key' | 'bearer' | 'oauth2' | 'basic' | 'webhook_hmac';

export type ConnectorMode = 'sandbox' | 'live';

export type ConnectorHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type ConnectorActionConfig = {
  id: string;
  name: string;
  description: string;
  method: ConnectorHttpMethod;
  pathTemplate: string;
  queryTemplate?: Record<string, string>;
  bodyTemplate?: unknown;
  headers?: Record<string, string>;
  sandboxMockResponse?: unknown;
};

/** How a saved credential is reported. `maskedHint` is a tail, never the value. */
export type ConnectorCredentialStatus = {
  configured: boolean;
  maskedHint: string | null;
  source: 'vault' | 'env' | 'none';
  envName?: string;
};

export type ConnectorOAuthConfig = {
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
  extraParams?: Record<string, string>;
};

export type ConnectorConfig = {
  id: string;
  name: string;
  description: string;
  category: ConnectorCategory;
  templateId: string;
  enabled: boolean;
  mode: ConnectorMode;
  baseUrl: string;
  authType: ConnectorAuthType;
  apiKeyHeader?: string;
  apiKeyPrefix?: string;
  credential: ConnectorCredentialStatus;
  webhookAuth: ConnectorCredentialStatus;
  actions: ConnectorActionConfig[];
  allowInsecureHttp: boolean;
  oauth?: ConnectorOAuthConfig;
  createdAt: string;
  updatedAt: string;
  lastSuccessAt: string | null;
  lastError: string | null;
};

export type ConnectorTemplate = {
  id: string;
  name: string;
  description: string;
  category: ConnectorCategory;
  authType: ConnectorAuthType;
  defaultBaseUrl: string;
  credentialLabel?: string;
  apiKeyHeader?: string;
  apiKeyPrefix?: string;
  oauth?: ConnectorOAuthConfig;
  actions: ConnectorActionConfig[];
  docsUrl?: string;
};

/**
 * Write-only credential fields. Callers may send these. Responses must not.
 * An `envName` such as `SEAM_API_KEY` or `env:SEAM_API_KEY` binds the connector
 * to a worker variable instead of storing the value.
 */
export type ConnectorCredentialInput = {
  apiKey?: string;
  bearerToken?: string;
  basicUser?: string;
  basicPassword?: string;
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthRefreshToken?: string;
  oauthAccessToken?: string;
  webhookHmacSecret?: string;
  webhookToken?: string;
  envName?: string;
};

export type ConnectorDraft = {
  id?: string;
  name?: string;
  description?: string;
  category?: ConnectorCategory;
  templateId?: string;
  enabled?: boolean;
  mode?: ConnectorMode;
  baseUrl?: string;
  authType?: ConnectorAuthType;
  apiKeyHeader?: string;
  apiKeyPrefix?: string;
  actions?: ConnectorActionConfig[];
  allowInsecureHttp?: boolean;
  oauth?: ConnectorOAuthConfig;
};

export type ConnectorTestResult = {
  ok: boolean;
  sandbox: boolean;
  connectorId: string;
  actionId: string;
  code?: 'not-found' | 'invalid' | 'sandbox' | 'live' | 'disabled';
  status?: number;
  wouldSend?: {
    method: string;
    url: string;
    hasAuth: boolean;
  };
  renderedBody?: unknown;
  response?: unknown;
  error?: string;
  trace: string[];
};

export type InboundWebhookLog = {
  id: string;
  connectorId: string;
  receivedAt: string;
  sandbox: boolean;
  verified: boolean;
  eventType?: string;
  payload: unknown;
};

export type OAuthSessionState = {
  state: string;
  connectorId: string;
  redirectUri: string;
  createdAt: string;
  expiresAt: string;
};

export type ConnectorRegistryPayload = {
  connectors: ConnectorConfig[];
  templates: ConnectorTemplate[];
  events: InboundWebhookLog[];
};

export const CONNECTOR_CATEGORIES: readonly ConnectorCategory[] = [
  'smart_home',
  'booking_channel',
  'payment',
  'delivery',
  'messaging',
  'calendar',
  'crm',
  'analytics',
  'custom',
];

export const CONNECTOR_CATEGORY_LABELS: Record<ConnectorCategory, string> = {
  smart_home: 'Smart Home',
  booking_channel: 'Booking',
  payment: 'Payments',
  delivery: 'Delivery',
  messaging: 'Messaging',
  calendar: 'Calendar',
  crm: 'CRM',
  analytics: 'Analytics',
  custom: 'Custom',
};

export const CONNECTOR_AUTH_TYPES: readonly ConnectorAuthType[] = [
  'none',
  'api_key',
  'bearer',
  'oauth2',
  'basic',
  'webhook_hmac',
];

export const CONNECTOR_MODES: readonly ConnectorMode[] = ['sandbox', 'live'];

export function isConnectorCategory(value: unknown): value is ConnectorCategory {
  return typeof value === 'string' && (CONNECTOR_CATEGORIES as readonly string[]).includes(value);
}

export function isConnectorAuthType(value: unknown): value is ConnectorAuthType {
  return typeof value === 'string' && (CONNECTOR_AUTH_TYPES as readonly string[]).includes(value);
}

export function isConnectorMode(value: unknown): value is ConnectorMode {
  return value === 'sandbox' || value === 'live';
}

function act(
  id: string,
  name: string,
  description: string,
  method: ConnectorHttpMethod,
  pathTemplate: string,
  extra: Partial<Pick<ConnectorActionConfig, 'queryTemplate' | 'bodyTemplate' | 'headers' | 'sandboxMockResponse'>> = {},
): ConnectorActionConfig {
  return {
    id,
    name,
    description,
    method,
    pathTemplate,
    sandboxMockResponse: { sandbox: true, ok: true, action: id },
    ...extra,
  };
}

const GOOGLE_OAUTH: ConnectorOAuthConfig = {
  authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenUrl: 'https://oauth2.googleapis.com/token',
  scopes: [],
  extraParams: { access_type: 'offline', prompt: 'consent' },
};

const preview = (action: string, extra?: Record<string, unknown>) => ({ sandbox: true, ok: true, action, ...extra });

/**
 * Ready-made connectors. Adding a house to a new app is a new row here, or a
 * custom row saved at runtime — the executor does not switch on these ids.
 */
export const CONNECTOR_TEMPLATES: readonly ConnectorTemplate[] = [
  {
    id: 'home-assistant',
    name: 'Home Assistant',
    description: 'Lights, locks, climate, and scenes on a local Home Assistant.',
    category: 'smart_home',
    authType: 'bearer',
    defaultBaseUrl: 'https://homeassistant.local:8123',
    credentialLabel: 'Long-lived access token',
    docsUrl: 'https://developers.home-assistant.io/docs/api/rest/',
    actions: [
      act('list-states', 'List states', 'Read every entity state.', 'GET', '/api/states'),
      act('call-service', 'Call a service', 'Run a Home Assistant service.', 'POST', '/api/services/{{domain}}/{{service}}', {
        bodyTemplate: { entity_id: '{{entityId}}' },
        sandboxMockResponse: preview('call-service'),
      }),
    ],
  },
  {
    id: 'seam',
    name: 'Seam',
    description: 'Locks and access codes through Seam.',
    category: 'smart_home',
    authType: 'api_key',
    defaultBaseUrl: 'https://connect.getseam.com',
    credentialLabel: 'Seam API key',
    apiKeyHeader: 'Authorization',
    apiKeyPrefix: 'Bearer ',
    docsUrl: 'https://docs.seam.co/',
    actions: [
      act('list-devices', 'List devices', 'List locks connected to Seam.', 'POST', '/devices/list', {
        bodyTemplate: {},
      }),
      act('lock', 'Lock a door', 'Lock one device.', 'POST', '/locks/lock_door', {
        bodyTemplate: { device_id: '{{deviceId}}' },
      }),
    ],
  },
  {
    id: 'smartthings',
    name: 'SmartThings',
    description: 'Samsung SmartThings devices with a personal access token.',
    category: 'smart_home',
    authType: 'bearer',
    defaultBaseUrl: 'https://api.smartthings.com',
    credentialLabel: 'Personal access token',
    docsUrl: 'https://developer.smartthings.com/docs/api/public',
    actions: [
      act('list-devices', 'List devices', 'List SmartThings devices.', 'GET', '/v1/devices'),
      act('run-command', 'Run a command', 'Send a device command.', 'POST', '/v1/devices/{{deviceId}}/commands', {
        bodyTemplate: { commands: [{ capability: '{{capability}}', command: '{{command}}' }] },
      }),
    ],
  },
  {
    id: 'tuya',
    name: 'Tuya',
    description: 'Tuya / Smart Life devices on the cloud API.',
    category: 'smart_home',
    authType: 'api_key',
    defaultBaseUrl: 'https://openapi.tuyaus.com',
    credentialLabel: 'Tuya access token',
    apiKeyHeader: 'access_token',
    docsUrl: 'https://developer.tuya.com/en/docs/cloud/',
    actions: [
      act('device-status', 'Device status', 'Read one device.', 'GET', '/v1.0/devices/{{deviceId}}'),
      act('send-command', 'Send a command', 'Send a device command.', 'POST', '/v1.0/devices/{{deviceId}}/commands', {
        bodyTemplate: { commands: [{ code: '{{code}}', value: '{{value}}' }] },
      }),
    ],
  },
  {
    id: 'hospitable',
    name: 'Hospitable',
    description: 'Reservations and guest messages from Hospitable.',
    category: 'booking_channel',
    authType: 'bearer',
    defaultBaseUrl: 'https://public.api.hospitable.com/v2',
    credentialLabel: 'Hospitable personal access token',
    docsUrl: 'https://developer.hospitable.com/',
    actions: [
      act('list-reservations', 'List reservations', 'Read reservations.', 'GET', '/reservations'),
      act('list-properties', 'List properties', 'Read properties.', 'GET', '/properties'),
    ],
  },
  {
    id: 'stripe',
    name: 'Stripe / Stripe Issuing',
    description: 'Charges, refunds, and Issuing cards. Stripe expects form bodies.',
    category: 'payment',
    authType: 'bearer',
    defaultBaseUrl: 'https://api.stripe.com',
    credentialLabel: 'Secret key',
    docsUrl: 'https://docs.stripe.com/api',
    actions: [
      act('create-payment-intent', 'Create a PaymentIntent', 'Start a card payment.', 'POST', '/v1/payment_intents', {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        bodyTemplate: 'amount={{amount}}&currency={{currency}}&description={{description}}',
      }),
      act('list-issuing-cards', 'List Issuing cards', 'List issued cards.', 'GET', '/v1/issuing/cards'),
      act('create-issuing-card', 'Create an Issuing card', 'Issue a virtual card.', 'POST', '/v1/issuing/cards', {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        bodyTemplate: 'cardholder={{cardholder}}&currency={{currency}}&type={{type}}',
      }),
    ],
  },
  {
    id: 'amazon-ordering',
    name: 'Amazon Ordering',
    description: 'Product orders against a Selling Partner or house order endpoint.',
    category: 'delivery',
    authType: 'bearer',
    defaultBaseUrl: 'https://sellingpartnerapi-na.amazon.com',
    credentialLabel: 'Access token',
    docsUrl: 'https://developer-docs.amazon.com/sp-api/',
    actions: [
      act('list-orders', 'List orders', 'Read recent orders.', 'GET', '/orders/v0/orders', {
        queryTemplate: { MarketplaceIds: '{{marketplaceId}}', CreatedAfter: '{{createdAfter}}' },
      }),
      act('get-order', 'Get an order', 'Read one order.', 'GET', '/orders/v0/orders/{{orderId}}'),
    ],
  },
  {
    id: 'walmart-delivery',
    name: 'Walmart Delivery',
    description: 'Walmart delivery quotes and bookings.',
    category: 'delivery',
    authType: 'bearer',
    defaultBaseUrl: 'https://developer.api.walmart.com',
    credentialLabel: 'Access token',
    docsUrl: 'https://developer.walmart.com/',
    actions: [
      act('delivery-quote', 'Delivery quote', 'Ask for a delivery quote.', 'POST', '/v3/deliveries/quote', {
        bodyTemplate: { pickupAddress: '{{pickupAddress}}', dropoffAddress: '{{dropoffAddress}}' },
      }),
      act('create-delivery', 'Book a delivery', 'Book a quoted delivery.', 'POST', '/v3/deliveries', {
        bodyTemplate: { quoteId: '{{quoteId}}' },
      }),
    ],
  },
  {
    id: 'uber-eats',
    name: 'Uber Eats / Direct',
    description: 'Uber Eats orders and Uber Direct courier deliveries.',
    category: 'delivery',
    authType: 'bearer',
    defaultBaseUrl: 'https://api.uber.com',
    credentialLabel: 'Access token',
    docsUrl: 'https://developer.uber.com/docs/deliveries',
    actions: [
      act('create-eats-delivery', 'Uber Eats delivery', 'Create an Eats delivery.', 'POST', '/v1/eats/deliveries', {
        bodyTemplate: { quote_id: '{{quoteId}}' },
      }),
      act('create-direct-delivery', 'Uber Direct delivery', 'Create a Direct courier delivery.', 'POST', '/v1/customers/{{customerId}}/deliveries', {
        bodyTemplate: { pickup_name: '{{pickupName}}', dropoff_address: '{{dropoffAddress}}' },
      }),
    ],
  },
  {
    id: 'twilio-sms',
    name: 'Twilio SMS',
    description: 'Send a text. The username is the Account SID and the password is the auth token.',
    category: 'messaging',
    authType: 'basic',
    defaultBaseUrl: 'https://api.twilio.com',
    credentialLabel: 'Auth token',
    docsUrl: 'https://www.twilio.com/docs/sms',
    actions: [
      act('send-sms', 'Send a text', 'Send one SMS.', 'POST', '/2010-04-01/Accounts/{{accountSid}}/Messages.json', {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        bodyTemplate: 'To={{to}}&From={{from}}&Body={{body}}',
      }),
    ],
  },
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'Send mail as the connected Google account.',
    category: 'messaging',
    authType: 'oauth2',
    defaultBaseUrl: 'https://gmail.googleapis.com',
    credentialLabel: 'OAuth client secret',
    oauth: {
      ...GOOGLE_OAUTH,
      scopes: ['https://www.googleapis.com/auth/gmail.send'],
    },
    docsUrl: 'https://developers.google.com/gmail/api',
    actions: [
      act('send-message', 'Send a message', 'Send a raw RFC 2822 message.', 'POST', '/gmail/v1/users/me/messages/send', {
        bodyTemplate: { raw: '{{raw}}' },
      }),
    ],
  },
  {
    id: 'google-calendar',
    name: 'Google Calendar',
    description: 'Read and create events on the primary calendar.',
    category: 'calendar',
    authType: 'oauth2',
    defaultBaseUrl: 'https://www.googleapis.com',
    credentialLabel: 'OAuth client secret',
    oauth: {
      ...GOOGLE_OAUTH,
      scopes: ['https://www.googleapis.com/auth/calendar.events'],
    },
    docsUrl: 'https://developers.google.com/calendar/api',
    actions: [
      act('list-events', 'List events', 'Read upcoming events.', 'GET', '/calendar/v3/calendars/primary/events'),
      act('create-event', 'Create an event', 'Add an event.', 'POST', '/calendar/v3/calendars/primary/events', {
        bodyTemplate: { summary: '{{summary}}', start: { dateTime: '{{start}}' }, end: { dateTime: '{{end}}' } },
      }),
    ],
  },
  {
    id: 'hubspot',
    name: 'HubSpot CRM',
    description: 'Contacts in a HubSpot portal.',
    category: 'crm',
    authType: 'oauth2',
    defaultBaseUrl: 'https://api.hubapi.com',
    credentialLabel: 'OAuth client secret',
    oauth: {
      authorizeUrl: 'https://app.hubspot.com/oauth/authorize',
      tokenUrl: 'https://api.hubapi.com/oauth/v1/token',
      scopes: ['crm.objects.contacts.read', 'crm.objects.contacts.write'],
    },
    docsUrl: 'https://developers.hubspot.com/docs/api/crm/contacts',
    actions: [
      act('list-contacts', 'List contacts', 'Read contacts.', 'GET', '/crm/v3/objects/contacts'),
      act('create-contact', 'Create a contact', 'Add a contact.', 'POST', '/crm/v3/objects/contacts', {
        bodyTemplate: { properties: { email: '{{email}}', firstname: '{{firstName}}', lastname: '{{lastName}}' } },
      }),
    ],
  },
  {
    id: 'analytics-webhook',
    name: 'Analytics Webhook',
    description: 'Post events to an analytics collector, and accept signed events back.',
    category: 'analytics',
    authType: 'webhook_hmac',
    defaultBaseUrl: 'https://analytics.example.com',
    credentialLabel: 'HMAC secret',
    actions: [
      act('track', 'Track an event', 'Post one analytics event.', 'POST', '/events', {
        bodyTemplate: { event: '{{event}}', house: '{{house}}', at: '{{at}}' },
      }),
    ],
  },
  {
    id: 'custom',
    name: 'Custom REST / Webhook App',
    description: 'Any HTTPS API. Set the base URL, the auth, and the path. No code change.',
    category: 'custom',
    authType: 'api_key',
    defaultBaseUrl: 'https://api.example.com',
    credentialLabel: 'API key',
    apiKeyHeader: 'X-API-Key',
    actions: [
      act('request', 'Request', 'Call a path on this API.', 'GET', '/{{path}}'),
    ],
  },
];

export function connectorTemplateById(id: string): ConnectorTemplate | undefined {
  return CONNECTOR_TEMPLATES.find((template) => template.id === id);
}
