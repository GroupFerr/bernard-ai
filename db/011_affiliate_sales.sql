CREATE TABLE affiliate_sales (
 product uuid NOT NULL REFERENCES commercial_products(task_id),
 program text NOT NULL, reference text NOT NULL, sold_on date NOT NULL,
 gross_cents bigint NOT NULL CHECK(gross_cents>=0), commission_cents bigint NOT NULL CHECK(commission_cents>=0),
 source_name text NOT NULL, imported_by uuid NOT NULL REFERENCES accounts, imported_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(program,reference)
);
