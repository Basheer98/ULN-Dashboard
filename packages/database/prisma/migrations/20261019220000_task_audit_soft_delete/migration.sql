-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "TaskAuditAction" AS ENUM ('created', 'reassigned', 'status_changed', 'priority_changed', 'updated', 'deleted');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tasks_deleted_at_idx" ON "tasks"("deleted_at");

-- CreateTable
CREATE TABLE IF NOT EXISTS "task_audit_events" (
    "id" TEXT NOT NULL,
    "task_id" TEXT NOT NULL,
    "task_title" TEXT NOT NULL,
    "action" "TaskAuditAction" NOT NULL,
    "actor_id" TEXT NOT NULL,
    "actor_email" TEXT NOT NULL,
    "actor_name" TEXT,
    "from_status" "TaskStatus",
    "to_status" "TaskStatus",
    "from_assignee_id" TEXT,
    "to_assignee_id" TEXT,
    "from_assignee_name" TEXT,
    "to_assignee_name" TEXT,
    "from_priority" "TaskPriority",
    "to_priority" "TaskPriority",
    "detail" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "task_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "task_audit_events_task_id_created_at_idx" ON "task_audit_events"("task_id", "created_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "task_audit_events_actor_id_created_at_idx" ON "task_audit_events"("actor_id", "created_at");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "task_audit_events" ADD CONSTRAINT "task_audit_events_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "task_audit_events" ADD CONSTRAINT "task_audit_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
