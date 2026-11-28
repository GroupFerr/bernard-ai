CREATE TABLE accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), login text NOT NULL UNIQUE,
 role text NOT NULL CHECK(role IN ('fundador','analista','revisor')), password_hash text NOT NULL,
 CHECK(login ~ '^[a-z0-9._-]{3,48}$')
);
CREATE UNIQUE INDEX one_founder ON accounts(role) WHERE role='fundador';
CREATE TABLE sessions (digest text PRIMARY KEY, actor uuid NOT NULL REFERENCES accounts, expires_at timestamptz NOT NULL);
CREATE TABLE login_attempts (bucket text PRIMARY KEY, attempts integer NOT NULL, since timestamptz NOT NULL);
CREATE TABLE offers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL CHECK(length(title) BETWEEN 1 AND 160),
 source text NOT NULL CHECK(length(source) BETWEEN 1 AND 500), author uuid NOT NULL REFERENCES accounts,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), offer_id uuid NOT NULL UNIQUE REFERENCES offers,
 state text NOT NULL DEFAULT 'registrada' CHECK(state IN ('registrada','analisada','em_revisao','aguarda_aceite','aprovada','recusada')),
 assigned text NOT NULL DEFAULT 'COM-01', analysis text, reviewer uuid REFERENCES accounts,
 version integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tasks_queue ON tasks(state,updated_at);
CREATE TABLE audit_events (
 seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, task_id uuid NOT NULL REFERENCES tasks,
 actor uuid NOT NULL REFERENCES accounts, action text NOT NULL, evidence text NOT NULL,
 from_state text, to_state text NOT NULL, at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_task ON audit_events(task_id,seq);
