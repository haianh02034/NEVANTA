-- Read-only. Run as the migration operator before applying the T3 migration.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;

WITH duplicates AS (
  SELECT 'placements' AS entity, count(*) AS affected_rows
  FROM public.placements
  WHERE old_placement_id IS NULL AND application_id IS NOT NULL
  GROUP BY application_id
  HAVING count(*) > 1
  UNION ALL
  SELECT 'charges', count(*)
  FROM public.charges
  WHERE charge_status <> 'CANCELLED'
  GROUP BY direction || ':' || object_ref_id || ':' || fee_type || ':' || milestone
  HAVING count(*) > 1
  UNION ALL
  SELECT 'checkpoint_conclusions', count(*)
  FROM public.checkpoint_conclusions
  WHERE conclusion_status <> 'SUPERSEDED'
  GROUP BY checkpoint_id, metric_code, conclusion_version
  HAVING count(*) > 1
)
SELECT entities.entity, count(duplicates.affected_rows) AS duplicate_groups,
       coalesce(sum(duplicates.affected_rows), 0) AS affected_rows
FROM (VALUES ('placements'), ('charges'), ('checkpoint_conclusions')) AS entities(entity)
LEFT JOIN duplicates USING (entity)
GROUP BY entities.entity
ORDER BY entities.entity;

COMMIT;
