-- Separate from FESTA applications, payments and participant records.
-- Only a date and count are kept. Request content and visitor identifiers are not stored.
CREATE TABLE IF NOT EXISTS festa60_chat_quota (
  jst_day TEXT PRIMARY KEY,
  request_count INTEGER NOT NULL CHECK (request_count BETWEEN 1 AND 120)
);
