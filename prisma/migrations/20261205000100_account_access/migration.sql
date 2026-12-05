ALTER TABLE User ADD active BOOLEAN NOT NULL DEFAULT TRUE, ADD deactivatedAt DATETIME(3), ADD mustChangePassword BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE Adjustment ADD decidedByRole ENUM('EMPLOYEE','SUPERVISOR','REVIEWER','CEO');
UPDATE Adjustment a JOIN User u ON u.id=a.decidedById SET a.decidedByRole=u.role;
CREATE TABLE LoginAttempt (
 id INTEGER NOT NULL AUTO_INCREMENT PRIMARY KEY, email VARCHAR(191) NOT NULL, ip VARCHAR(45) NOT NULL,
 blocked BOOLEAN NOT NULL DEFAULT FALSE, success BOOLEAN NOT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX LoginAttempt_email_success_createdAt_idx(email,success,createdAt),
 INDEX LoginAttempt_ip_success_createdAt_idx(ip,success,createdAt)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE LoginLock (scope VARCHAR(191) PRIMARY KEY) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
