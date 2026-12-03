-- A mesma leitura de oferta pode produzir uma recomendação executiva sob mandato próprio.
ALTER TABLE pilot_jobs DROP CONSTRAINT pilot_jobs_agent_id_check,
  ADD CONSTRAINT pilot_agent_scope CHECK(agent_id='COM-01' OR (agent_id='Rex' AND mode='generative')),
  ADD COLUMN parent_mandate uuid UNIQUE REFERENCES pilot_jobs(id),
  ADD CHECK(parent_mandate IS NULL OR (agent_id='COM-01' AND parent_mandate<>id));
