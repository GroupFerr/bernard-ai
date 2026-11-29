CREATE TABLE pilot_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL UNIQUE REFERENCES tasks,
  issuer uuid NOT NULL REFERENCES accounts,
  agent_id text NOT NULL REFERENCES workforce CHECK (agent_id = 'COM-01'),
  capability text NOT NULL CHECK (capability = 'offer.inspect.v1'),
  task_version integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '1 hour'),
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','review','cancelled','blocked')),
  calls integer NOT NULL DEFAULT 0 CHECK (calls BETWEEN 0 AND 1),
  result jsonb,
  reason text,
  finished_at timestamptz,
  CHECK ((state = 'review') = (result IS NOT NULL)),
  CHECK ((state = 'review') = (calls = 1)),
  CHECK ((state = 'queued') = (finished_at IS NULL))
);
CREATE INDEX pilot_queue ON pilot_jobs(created_at,id) WHERE state = 'queued';
