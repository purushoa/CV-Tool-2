-- CV Tool 2 - Integration Migration
-- For existing databases using the original schema.
-- Run only once, after backing up the database.
-- Do not run if these columns already exist.

USE CV_Tool;

ALTER TABLE certificates
ADD COLUMN expiry_date VARCHAR(20) NULL
AFTER issue_date;

ALTER TABLE cvs
ADD COLUMN editor_data JSON NULL,
ADD COLUMN updated_at TIMESTAMP
DEFAULT CURRENT_TIMESTAMP
ON UPDATE CURRENT_TIMESTAMP;