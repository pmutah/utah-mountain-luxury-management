import { marketDb, readRows, writeRow, type DbRead } from './market-db';

/**
 * Tables for the public booking extras.
 *
 * Quotes, watches, reviews, boards, referrals, and add-on asks. None of these writes change a booking,
 * an expense, or a receipt. A failed read is a failure, not an empty list.
 */

const TABLES = [
  `CREATE TABLE IF NOT EXISTS saved_quotes (
    id TEXT PRIMARY KEY, house TEXT NOT NULL, check_in TEXT NOT NULL, check_out TEXT NOT NULL,
    guests INTEGER, email TEXT NOT NULL, href TEXT NOT NULL, mailed INTEGER NOT NULL DEFAULT 0,
    followup TEXT NOT NULL DEFAULT 'none', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS date_watches (
    id TEXT PRIMARY KEY, house TEXT NOT NULL, check_in TEXT NOT NULL, check_out TEXT NOT NULL,
    guests INTEGER, email TEXT NOT NULL, quotable INTEGER, status TEXT NOT NULL DEFAULT 'saved',
    created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS guest_reviews (
    id TEXT PRIMARY KEY, house TEXT NOT NULL, who TEXT NOT NULL, stay_month TEXT NOT NULL,
    rating INTEGER, body TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS trip_boards (
    token TEXT PRIMARY KEY, house TEXT NOT NULL, check_in TEXT NOT NULL, check_out TEXT NOT NULL,
    guests INTEGER, total REAL, votes_json TEXT NOT NULL DEFAULT '[]', rooms_json TEXT NOT NULL DEFAULT '[]',
    paid_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS referrals (
    code TEXT PRIMARY KEY, email TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS experience_orders (
    id TEXT PRIMARY KEY, house TEXT NOT NULL, item_id TEXT NOT NULL, email TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '', price REAL, status TEXT NOT NULL DEFAULT 'asked',
    vendor_token TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS vendor_links (house TEXT PRIMARY KEY, token TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS message_auto (house TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0)`,
];

let ready = false;

export async function ensureElite(env: unknown): Promise<boolean> {
  if (ready) return true;
  const db = marketDb(env);
  if (!db) return false;
  try {
    for (const sql of TABLES) await db.prepare(sql).run();
    ready = true;
    return true;
  } catch {
    return false;
  }
}

export function newToken(bytes = 16): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((part) => part.toString(16).padStart(2, '0')).join('');
}

const CAP = 400;

/** Refuse a public write once the day is full. A failed count is a refusal, not a free pass. */
export async function underCap(env: unknown, table: string, day: string): Promise<boolean> {
  const known = [
    'saved_quotes',
    'date_watches',
    'guest_reviews',
    'trip_boards',
    'referrals',
    'experience_orders',
  ];
  if (!known.includes(table)) return false;
  const read = await readRows<{ n: number }>(
    env,
    `SELECT 1 AS n FROM ${table} WHERE created_at >= ? LIMIT ${CAP + 1}`,
    day,
  );
  if (!read.ok) return false;
  return read.rows.length < CAP;
}

export async function insertRow(env: unknown, sql: string, ...binds: unknown[]) {
  return writeRow(env, sql, ...binds);
}

export async function rowsOf<T>(env: unknown, sql: string, ...binds: unknown[]): Promise<DbRead<T>> {
  return readRows<T>(env, sql, ...binds);
}

export function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
