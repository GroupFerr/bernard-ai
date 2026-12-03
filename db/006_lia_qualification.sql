-- Qualificação institucional ratificada em V8.12; independente do histórico de cada instalação.
ALTER TABLE workforce ADD COLUMN qualification text
  CHECK (qualification IS NULL OR (id='COM-01' AND qualification='L4'));
UPDATE workforce SET qualification='L4' WHERE id='COM-01';
