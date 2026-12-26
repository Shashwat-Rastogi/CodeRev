-- CreateTable
CREATE TABLE "RevisionReviewHistory" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "quality" TEXT NOT NULL,
    "previousInterval" INTEGER NOT NULL,
    "nextInterval" INTEGER NOT NULL,
    "previousEaseFactor" DOUBLE PRECISION NOT NULL,
    "nextEaseFactor" DOUBLE PRECISION NOT NULL,
    "previousDueDate" TIMESTAMP(3) NOT NULL,
    "nextDueDate" TIMESTAMP(3) NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevisionReviewHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MockInterviewSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL DEFAULT 'MEDIUM',
    "problemId" TEXT,
    "problemTitle" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'cpp',
    "code" TEXT NOT NULL DEFAULT '',
    "messagesJson" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "evaluationJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "MockInterviewSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RevisionReviewHistory_cardId_reviewedAt_idx" ON "RevisionReviewHistory"("cardId", "reviewedAt");

-- CreateIndex
CREATE INDEX "RevisionReviewHistory_userId_reviewedAt_idx" ON "RevisionReviewHistory"("userId", "reviewedAt");

-- CreateIndex
CREATE INDEX "MockInterviewSession_userId_createdAt_idx" ON "MockInterviewSession"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "MockInterviewSession_userId_status_idx" ON "MockInterviewSession"("userId", "status");

-- AddForeignKey
ALTER TABLE "RevisionReviewHistory" ADD CONSTRAINT "RevisionReviewHistory_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "RevisionCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
