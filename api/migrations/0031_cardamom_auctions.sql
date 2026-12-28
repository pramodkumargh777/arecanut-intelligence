-- Small cardamom e-auctions published by the Spices Board (docs/CARDAMOM.md). Additive: no other table is touched.
-- Undo:
--   DROP TABLE cardamom_auctions;
--   DELETE FROM source_ingestion_runs WHERE source_id = 'source-spices-board-cardamom';
--   DELETE FROM data_sources WHERE id = 'source-spices-board-cardamom';
INSERT OR IGNORE INTO data_sources (id, source_key, name, source_type) VALUES
  ('source-spices-board-cardamom', 'spices_board_cardamom', 'Spices Board: daily auction price of small cardamom', 'public_report');

-- One row per auction, keyed by the Spices Board's own record number. `raw_record` is the record as published; when the
-- source corrects one, the copy before it stays in `previous_record`.
CREATE TABLE cardamom_auctions (
  source_id INTEGER PRIMARY KEY,
  auction_date TEXT NOT NULL,
  auctioneer TEXT NOT NULL,
  lots INTEGER,
  arrived_kg REAL,
  sold_kg REAL,
  minimum_price REAL,
  average_price REAL,
  maximum_price REAL,
  status TEXT NOT NULL CHECK (status IN ('published', 'held', 'rejected', 'withdrawn')),
  status_reason TEXT,
  raw_record TEXT NOT NULL,
  previous_record TEXT,
  first_fetched_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  CHECK (status <> 'published' OR (lots IS NOT NULL AND sold_kg > 0 AND average_price > 0 AND maximum_price >= average_price
    AND (minimum_price IS NULL OR minimum_price <= average_price)))
);
CREATE INDEX idx_cardamom_auctions_status_date ON cardamom_auctions(status, auction_date);

UPDATE commodity_configs SET notes = 'Small cardamom: Spices Board e-auction prices in INR/kg, one record per auction (/cardamom). Large cardamom has no source here.'
WHERE commodity_id = 'commodity-cardamom';
