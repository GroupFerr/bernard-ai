REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO bai_app;
GRANT SELECT ON accounts,offers,tasks,audit_events TO bai_app;
GRANT INSERT ON offers,tasks,audit_events TO bai_app;
GRANT UPDATE ON tasks TO bai_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON sessions,login_attempts TO bai_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO bai_app;
GRANT SELECT ON divisions,workforce TO bai_app;
