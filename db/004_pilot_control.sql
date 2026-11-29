CREATE TABLE pilot_policy (
  capability text PRIMARY KEY CHECK(capability='offer.inspect.v1'),
  enabled boolean NOT NULL,
  changed_by uuid REFERENCES accounts,
  changed_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO pilot_policy(capability,enabled) VALUES ('offer.inspect.v1',true);
CREATE TABLE pilot_policy_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor uuid NOT NULL REFERENCES accounts,
  enabled boolean NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
