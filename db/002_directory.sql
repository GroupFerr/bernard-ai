CREATE TABLE divisions(name text PRIMARY KEY);
CREATE TABLE workforce(id text PRIMARY KEY, name text NOT NULL, position text NOT NULL, division text REFERENCES divisions, supervisor text NOT NULL, floor smallint NOT NULL CHECK(floor BETWEEN 0 AND 46));
INSERT INTO divisions VALUES ('Commerce'), ('Affiliates'), ('Media'), ('Studios'), ('Digital'), ('Labs'), ('Capital'), ('Academy'), ('Marketing'), ('Automation'), ('Intelligence'), ('Operations');
INSERT INTO workforce VALUES
('Rex', 'Rex ∞', 'Gerência geral', NULL, 'Presidência', '45'),
('Toni', 'Toni ∞', 'Agenda', NULL, 'Rex', '44'),
('Welington', 'Welington', 'Consultoria comercial', NULL, 'Rex', '16'),
('Cleidy', 'Cleidy', 'Apoio jurídico', NULL, 'Rex', '40'),
('Richard Louid', 'Richard Louid', 'Direção de marketing', 'Marketing', 'Rex', '20'),
('COM-01', 'Lia', 'Pesquisadora de ofertas', 'Affiliates', 'Welington', '09'),
('CAP-01', 'Caio', 'Analista de conciliação', 'Capital', 'Rex', '42'),
('MKT-01', 'Íris', 'Estrategista criativa', 'Marketing', 'Richard Louid', '20'),
('REV-01', 'Nilo', 'Revisor independente', 'Operations', 'Rex', '36'),
('ARC-01', 'Ada', 'Arquiteta de software', 'Digital', 'Rex', '33'),
('FE-01', 'Otávio', 'Engenheiro de frontend', 'Digital', 'Ada', '33'),
('BE-01', 'Bia', 'Engenheira de backend', 'Digital', 'Ada', '33'),
('SEC-01', 'Dante', 'Arquiteto de segurança', 'Operations', 'Rex', '38'),
('QA-01', 'Mara', 'Engenheira de qualidade', 'Operations', 'Rex', '36'),
('UX-01', 'Eva', 'Designer de produto', 'Digital', 'Richard Louid', '25'),
('MOT-01', 'Teo', 'Designer de movimento', 'Studios', 'Richard Louid', '24'),
('PIX-01', 'Luma', 'Especialista em Pixel Art', 'Studios', 'Richard Louid', '25');
