-- db/schema.sql

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rewards (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stock_symbol VARCHAR(20) NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  rewarded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  idempotency_key VARCHAR(128),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS rewards_idempotency_idx ON rewards (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS rewards_user_rewarded_at_idx ON rewards (user_id, rewarded_at);

CREATE TABLE IF NOT EXISTS ledger_transactions (
  id BIGSERIAL PRIMARY KEY,
  reward_id BIGINT REFERENCES rewards(id) ON DELETE SET NULL,
  transaction_reference VARCHAR(128) UNIQUE,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id BIGSERIAL PRIMARY KEY,
  transaction_id BIGINT NOT NULL REFERENCES ledger_transactions(id) ON DELETE CASCADE,
  entry_type VARCHAR(20) NOT NULL CHECK (entry_type IN ('STOCK','CASH','FEE')),
  account VARCHAR(100) NOT NULL,
  stock_symbol VARCHAR(20),
  quantity NUMERIC(18,6),
  amount_in_inr NUMERIC(18,4),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ledger_transaction_idx ON ledger_entries (transaction_id);

CREATE TABLE IF NOT EXISTS stock_prices (
  id BIGSERIAL PRIMARY KEY,
  stock_symbol VARCHAR(20) NOT NULL,
  price_in_inr NUMERIC(18,4) NOT NULL,
  fetched_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS stock_prices_symbol_fetched_at_idx ON stock_prices (stock_symbol, fetched_at DESC);
