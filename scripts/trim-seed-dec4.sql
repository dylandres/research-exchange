-- Dec 4: the seed went from 6 companies and 8 labs to 2 companies (Meridian Health, Clause AI)
-- and 3 labs (Dr. Morgan, Dr. Okafor, Dr. Torres). db:setup only adds rows, so run this once on
-- an existing database, then run `npm run db:setup` to add the new seed rows (m8, report-summaries).
--
-- It also removes anything else tied to the removed accounts: matches with the removed labs and
-- challenges from the removed companies, including ones testers submitted. Check the counts in
-- step 1 first.

-- 1. Look before deleting (read-only).
SELECT 'challenges from removed companies' AS what, count(*) FROM challenges
  WHERE company_id IN ('harbor', 'northfield', 'gridline', 'parcel-loop')
UNION ALL
SELECT 'of those, not seed', count(*) FROM challenges
  WHERE company_id IN ('harbor', 'northfield', 'gridline', 'parcel-loop') AND source <> 'seed'
UNION ALL
SELECT 'matches with removed labs', count(*) FROM matches
  WHERE lab_id IN ('columbia-vision', 'nyu-robotics', 'columbia-energy', 'ct-markets', 'nyu-data-science')
UNION ALL
SELECT 'of those, not seed', count(*) FROM matches
  WHERE lab_id IN ('columbia-vision', 'nyu-robotics', 'columbia-energy', 'ct-markets', 'nyu-data-science')
    AND source <> 'seed';

-- 2. Delete, all or nothing.
BEGIN;
-- Old m4 and m8 point at removed challenges; the new ones come from db:setup.
DELETE FROM matches WHERE id IN ('m3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9');
DELETE FROM matches
  WHERE lab_id IN ('columbia-vision', 'nyu-robotics', 'columbia-energy', 'ct-markets', 'nyu-data-science');
DELETE FROM challenges WHERE company_id IN ('harbor', 'northfield', 'gridline', 'parcel-loop');
DELETE FROM labs WHERE id IN ('columbia-vision', 'nyu-robotics', 'columbia-energy', 'ct-markets', 'nyu-data-science');
DELETE FROM companies WHERE id IN ('harbor', 'northfield', 'gridline', 'parcel-loop');
COMMIT;
