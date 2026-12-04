CREATE TABLE weekly_opportunities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), week date NOT NULL, slot smallint NOT NULL CHECK(slot BETWEEN 1 AND 10),
 UNIQUE(week,slot), UNIQUE(week,source,mode), title text NOT NULL, source text NOT NULL, observed date NOT NULL,
 mode text NOT NULL CHECK(mode IN ('Venda própria','Dropshipping','Afiliado')), facts jsonb NOT NULL,
 actor uuid NOT NULL REFERENCES accounts, task_id uuid UNIQUE REFERENCES commercial_products
);
CREATE TABLE opportunity_photos(opportunity uuid PRIMARY KEY REFERENCES weekly_opportunities,jpeg bytea NOT NULL CHECK(octet_length(jpeg) BETWEEN 4 AND 750000));
CREATE TABLE commercial_editions (
 opportunity uuid NOT NULL REFERENCES weekly_opportunities, version int NOT NULL CHECK(version>0),
 state text NOT NULL CHECK(state IN ('Rascunho','Ajustes solicitados','Aprovada internamente')),
 material text NOT NULL, actor uuid NOT NULL REFERENCES accounts, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(opportunity,version)
);
CREATE TABLE ads_projects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text UNIQUE NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100));
INSERT INTO ads_projects(name) VALUES ('BERNARDOAI — Mercado Livre'),('BERNARDOAI — TikTok'),('BERNARDOAI — Hotmart'),('21Go!');
CREATE TABLE ads_observations(project uuid NOT NULL REFERENCES ads_projects, day date NOT NULL,account text NOT NULL,campaign text NOT NULL,adset text NOT NULL,ad text NOT NULL,
 source text NOT NULL, metrics jsonb NOT NULL, actor uuid NOT NULL REFERENCES accounts,
 PRIMARY KEY(project,day,account,campaign,adset,ad), UNIQUE(day,account,ad)
);
