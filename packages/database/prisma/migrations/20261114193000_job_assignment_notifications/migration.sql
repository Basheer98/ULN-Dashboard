-- Persist job assignments in the existing notification inbox.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'job_assigned';
