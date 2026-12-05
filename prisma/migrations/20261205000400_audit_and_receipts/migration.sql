CREATE TABLE PunchCounter (id INTEGER PRIMARY KEY, value INTEGER NOT NULL) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE Punch ADD nsr INTEGER NULL, ADD employeeName VARCHAR(191), ADD companyName VARCHAR(191), ADD companyCnpj VARCHAR(191);
UPDATE Punch p JOIN (SELECT id, ROW_NUMBER() OVER (ORDER BY at,id) AS seq FROM Punch) numbered ON numbered.id=p.id JOIN User u ON u.id=p.userId SET p.nsr=numbered.seq, p.employeeName=u.name;
CREATE UNIQUE INDEX Punch_nsr_key ON Punch(nsr);
INSERT INTO PunchCounter (id,value) SELECT 1,COALESCE(MAX(nsr),0) FROM Punch;
CREATE TABLE AuditLog (id INTEGER AUTO_INCREMENT PRIMARY KEY, actorId INTEGER NOT NULL, action VARCHAR(191) NOT NULL, targetType VARCHAR(191) NOT NULL, targetId VARCHAR(191) NOT NULL, `before` JSON, `after` JSON, ip VARCHAR(191), at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), INDEX AuditLog_targetType_targetId_at_idx(targetType,targetId,at), INDEX AuditLog_actorId_at_idx(actorId,at)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE LoginEvent (id INTEGER AUTO_INCREMENT PRIMARY KEY, email VARCHAR(191) NOT NULL, success BOOLEAN NOT NULL, ip VARCHAR(191) NOT NULL, at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), INDEX LoginEvent_email_at_idx(email,at)) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
INSERT INTO LoginEvent(email,success,ip,at) SELECT email,success,ip,createdAt FROM LoginAttempt;
