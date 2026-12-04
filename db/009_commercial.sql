CREATE TABLE commercial_stores (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL UNIQUE CHECK(length(name) BETWEEN 1 AND 100),
 owner_id uuid NOT NULL REFERENCES accounts
);
CREATE TABLE commercial_products (
 task_id uuid PRIMARY KEY REFERENCES tasks,
 mode text NOT NULL CHECK(mode IN ('vendedor','afiliado')),
 store_id uuid REFERENCES commercial_stores,
 supplier text NOT NULL,
 source_url text NOT NULL,
 category text NOT NULL,
 description text NOT NULL,
 image_url text NOT NULL,
 cost_cents bigint CHECK(cost_cents>=0),
 price_cents bigint CHECK(price_cents>=0),
 notes text NOT NULL
);
