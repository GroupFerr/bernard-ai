CREATE TABLE integration_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL,
  event_id text NOT NULL,
  task_id uuid NOT NULL REFERENCES tasks,
  resource text NOT NULL,
  topic text NOT NULL,
  application_id bigint NOT NULL,
  seller_id bigint NOT NULL,
  received_at timestamptz NOT NULL,
  UNIQUE(source, event_id)
);
