-- Saved quotes, date watches, reviews, trip boards, referrals, and add-on requests.
-- None of these tables change a booking, an expense, or a receipt.
-- A review stays pending until a host approves it.
-- A trip board does not hold a night.

CREATE TABLE IF NOT EXISTS saved_quotes (
  id TEXT PRIMARY KEY,
  house TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guests INTEGER,
  email TEXT NOT NULL,
  href TEXT NOT NULL,
  mailed INTEGER NOT NULL DEFAULT 0,
  followup TEXT NOT NULL DEFAULT 'none',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS date_watches (
  id TEXT PRIMARY KEY,
  house TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guests INTEGER,
  email TEXT NOT NULL,
  quotable INTEGER,
  status TEXT NOT NULL DEFAULT 'saved',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS guest_reviews (
  id TEXT PRIMARY KEY,
  house TEXT NOT NULL,
  who TEXT NOT NULL,
  stay_month TEXT NOT NULL,
  rating INTEGER,
  body TEXT NOT NULL,
  source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trip_boards (
  token TEXT PRIMARY KEY,
  house TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  guests INTEGER,
  total REAL,
  votes_json TEXT NOT NULL DEFAULT '[]',
  rooms_json TEXT NOT NULL DEFAULT '[]',
  paid_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS referrals (
  code TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS experience_orders (
  id TEXT PRIMARY KEY,
  house TEXT NOT NULL,
  item_id TEXT NOT NULL,
  email TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  price REAL,
  status TEXT NOT NULL DEFAULT 'asked',
  vendor_token TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vendor_links (
  house TEXT PRIMARY KEY,
  token TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS message_auto (
  house TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0
);
