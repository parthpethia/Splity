-- Scalability & query optimization indexes + materialized GroupBalanceCache

CREATE TABLE IF NOT EXISTS "GroupBalanceCache" (
  "groupId" TEXT NOT NULL,
  "balancesJson" JSONB NOT NULL,
  "pairwiseJson" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GroupBalanceCache_pkey" PRIMARY KEY ("groupId"),
  CONSTRAINT "GroupBalanceCache_groupId_fkey"
    FOREIGN KEY ("groupId") REFERENCES "Group"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Group_createdByUserId_idx" ON "Group" ("createdByUserId");
CREATE INDEX IF NOT EXISTS "Group_deleteAt_idx" ON "Group" ("deleteAt");
CREATE INDEX IF NOT EXISTS "Group_active_createdAt_idx"
  ON "Group" ("createdAt" DESC)
  WHERE "isDirect" = false AND "deleteAt" IS NULL;

CREATE INDEX IF NOT EXISTS "Participant_email_idx" ON "Participant" ("email");
CREATE INDEX IF NOT EXISTS "Participant_lower_email_idx"
  ON "Participant" (lower("email"))
  WHERE "email" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "Friend_directGroupId_idx" ON "Friend" ("directGroupId");
CREATE INDEX IF NOT EXISTS "Friend_email_idx" ON "Friend" ("email");
CREATE INDEX IF NOT EXISTS "Friend_lower_email_idx"
  ON "Friend" (lower("email"))
  WHERE "email" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "Expense_groupId_expenseDate_createdAt_idx"
  ON "Expense" ("groupId", "expenseDate" DESC, "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "Expense_paidById_idx" ON "Expense" ("paidById");

CREATE INDEX IF NOT EXISTS "ExpensePayer_participantId_idx" ON "ExpensePayer" ("participantId");
CREATE INDEX IF NOT EXISTS "ExpensePaidFor_participantId_idx" ON "ExpensePaidFor" ("participantId");

CREATE INDEX IF NOT EXISTS "Activity_groupId_time_idx" ON "Activity" ("groupId", "time" DESC);
CREATE INDEX IF NOT EXISTS "Activity_time_idx" ON "Activity" ("time" DESC);

ANALYZE "Group";
ANALYZE "Participant";
ANALYZE "Friend";
ANALYZE "Expense";
ANALYZE "ExpensePayer";
ANALYZE "ExpensePaidFor";
ANALYZE "Activity";
