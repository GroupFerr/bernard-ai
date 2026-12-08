CREATE TABLE affiliate_destinations (
 product uuid PRIMARY KEY REFERENCES commercial_products(task_id), program text NOT NULL,
 referral_url text NOT NULL, recorded_by uuid NOT NULL REFERENCES accounts, recorded_at timestamptz NOT NULL DEFAULT now()
);
