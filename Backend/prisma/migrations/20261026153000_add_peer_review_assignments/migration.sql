-- CreateTable: review_assignments
CREATE TABLE IF NOT EXISTS "review_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "start_index" INTEGER NOT NULL,
    "end_index" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "annotator_id" UUID NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "creator_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "review_assignments_pkey" PRIMARY KEY ("id")
);

-- AlterTable: assignments (preserve partition type)
ALTER TABLE "assignments" ADD COLUMN IF NOT EXISTS "type" VARCHAR(50) DEFAULT 'ANNOTATION';

-- AlterTable: annotations (review tracking fields)
ALTER TABLE "annotations" ADD COLUMN IF NOT EXISTS "reviewer_id" UUID,
ADD COLUMN IF NOT EXISTS "review_notes" TEXT,
ADD COLUMN IF NOT EXISTS "reviewed_at" TIMESTAMPTZ(6);

-- AlterTable: annotation_history (audit action and notes)
ALTER TABLE "annotation_history" ADD COLUMN IF NOT EXISTS "action" VARCHAR(50),
ADD COLUMN IF NOT EXISTS "notes" TEXT;

-- CreateIndex: review_assignments indexes
CREATE INDEX IF NOT EXISTS "review_assignments_reviewer_id_idx" ON "review_assignments"("reviewer_id");
CREATE INDEX IF NOT EXISTS "review_assignments_annotator_id_idx" ON "review_assignments"("annotator_id");
CREATE INDEX IF NOT EXISTS "review_assignments_start_index_end_index_idx" ON "review_assignments"("start_index", "end_index");

-- CreateIndex: annotations reviewer index
CREATE INDEX IF NOT EXISTS "annotations_reviewer_id_idx" ON "annotations"("reviewer_id");

-- AddForeignKey: review_assignments relations
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'review_assignments_annotator_id_fkey'
    ) THEN
        ALTER TABLE "review_assignments" ADD CONSTRAINT "review_assignments_annotator_id_fkey" 
            FOREIGN KEY ("annotator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'review_assignments_reviewer_id_fkey'
    ) THEN
        ALTER TABLE "review_assignments" ADD CONSTRAINT "review_assignments_reviewer_id_fkey" 
            FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'review_assignments_creator_id_fkey'
    ) THEN
        ALTER TABLE "review_assignments" ADD CONSTRAINT "review_assignments_creator_id_fkey" 
            FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey: annotations reviewer relation
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'annotations_reviewer_id_fkey'
    ) THEN
        ALTER TABLE "annotations" ADD CONSTRAINT "annotations_reviewer_id_fkey" 
            FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
