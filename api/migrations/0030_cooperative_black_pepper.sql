-- Black pepper tender rates from TSS (PEPPER, RAW PEPPER) and TMS Sirsi (PEPPER), beside TUMCOS (docs/BLACK_PEPPER.md).
DROP TRIGGER cooperative_source_commodity_insert;
CREATE TRIGGER cooperative_source_commodity_insert
BEFORE INSERT ON cooperative_quotes
WHEN NEW.commodity = 'black_pepper' AND NEW.source_key NOT IN ('tumcos', 'tss', 'tms')
BEGIN
  SELECT RAISE(ABORT, 'Only TUMCOS, TSS and TMS black pepper quotations are supported');
END;

INSERT OR IGNORE INTO commodity_aliases (id, commodity_id, source_key, source_name, mapping_status, evidence) VALUES
  ('ca-tss-black-pepper', 'commodity-black-pepper', 'tss', 'PEPPER', 'verified',
   'TSS rate table label (ಮೆಣಸು). Its average equalled Sirsi APMC''s black pepper modal price on 52 of 61 shared days, Apr-Dec 2026'),
  ('ca-tss-black-pepper-raw', 'commodity-black-pepper', 'tss', 'RAW PEPPER', 'verified', 'TSS rate table label (ಹಸಿ ಕಾಳು ಮೆಣಸು), item code 109'),
  ('ca-tms-black-pepper', 'commodity-black-pepper', 'tms', 'PEPPER', 'verified', 'TMS Sirsi general tender item code 15');

INSERT INTO commodity_capabilities (commodity_id, capability, status, note) VALUES
  ('commodity-black-pepper', 'cooperative_tss', 'available',
   'TSS tender averages for PEPPER and RAW PEPPER at Sirsi, Siddapur and Yellapur. INR/quintal is an operator assumption.'),
  ('commodity-black-pepper', 'cooperative_tms', 'available', 'TMS Sirsi tender averages for PEPPER, INR/quintal as TMS states.')
ON CONFLICT (commodity_id, capability) DO UPDATE SET status = excluded.status, note = excluded.note;

UPDATE commodity_configs SET notes = 'Daily APMC prices from AGMARKNET and TMS tender averages (INR/quintal). TSS and TUMCOS averages keep an assumed unit.'
WHERE commodity_id = 'commodity-black-pepper';

-- TMS's BOL KAALU (ಬೋಳಕಾಳು) is white pepper and had been filed as an arecanut grade. The rows stay as evidence, unpublished.
INSERT INTO cooperative_reviews (id, quote_id, action, reviewer, reviewed_at, previous_status, new_status)
SELECT lower(hex(randomblob(16))), id, 'reject', 'migration-0030', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), status, 'rejected'
FROM cooperative_quotes WHERE source_key = 'tms' AND variety = 'BOL KAALU' AND commodity = 'arecanut' AND status IN ('pending', 'verified');
UPDATE cooperative_quotes SET status = 'rejected', hold_reason = 'White pepper, not an arecanut grade'
WHERE source_key = 'tms' AND variety = 'BOL KAALU' AND commodity = 'arecanut' AND status IN ('pending', 'verified');
