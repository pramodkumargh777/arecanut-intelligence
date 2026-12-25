-- Black pepper daily APMC prices from AGMARKNET (docs/BLACK_PEPPER.md). Additive: arecanut rows are untouched.
-- The same data.gov.in resources, connectors, unit (Rs./Quintal) and tables as arecanut, under commodity "Black Pepper".
INSERT OR IGNORE INTO commodity_aliases (id, commodity_id, source_key, source_name, mapping_status, evidence) VALUES
  ('ca-agmarknet-black-pepper', 'commodity-black-pepper', 'agmarknet', 'Black pepper', 'verified', 'data.gov.in daily resource commodity value (2026-12-25)'),
  ('ca-agmarknet-history-black-pepper', 'commodity-black-pepper', 'agmarknet_history', 'Black pepper', 'verified', 'data.gov.in history resource commodity value, code 38 (2026-12-25)');

INSERT INTO commodity_capabilities (commodity_id, capability, status, note) VALUES
  ('commodity-black-pepper', 'daily_prices', 'available',
   'AGMARKNET modal prices as each APMC reports them. Some APMCs report far below what auctions pay; see /black-pepper.')
ON CONFLICT (commodity_id, capability) DO UPDATE SET status = excluded.status, note = excluded.note;

UPDATE commodity_configs SET notes = 'Daily APMC prices from AGMARKNET (INR/quintal). TUMCOS Channagiri averages keep an assumed unit.'
WHERE commodity_id = 'commodity-black-pepper';
