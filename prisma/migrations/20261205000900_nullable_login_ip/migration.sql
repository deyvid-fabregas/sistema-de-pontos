ALTER TABLE LoginAttempt MODIFY ip VARCHAR(45) NULL;
ALTER TABLE LoginEvent MODIFY ip VARCHAR(191) NULL;
UPDATE LoginAttempt SET ip = NULL WHERE ip = 'local';
UPDATE LoginEvent SET ip = NULL WHERE ip = 'local';
