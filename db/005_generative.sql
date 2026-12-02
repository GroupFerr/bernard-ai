-- Original table-level checks: review/result, review/calls, queued/finished_at.
ALTER TABLE pilot_jobs DROP CONSTRAINT pilot_jobs_check1,
  ADD COLUMN mode text NOT NULL DEFAULT 'deterministic' CHECK(mode IN ('deterministic','generative')),
  ADD COLUMN evidence jsonb,
  ADD CONSTRAINT pilot_execution_budget CHECK (
    (state='review' AND calls=1) OR
    (state<>'review' AND calls=0) OR
    (mode='generative' AND state='blocked' AND calls=1 AND evidence IS NOT NULL)
  );
