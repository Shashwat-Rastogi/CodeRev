-- CreateTable
CREATE TABLE "Defense" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "originalCode" TEXT NOT NULL,
    "changedCode" TEXT NOT NULL,
    "changeKind" TEXT NOT NULL,
    "changeLine" INTEGER NOT NULL,
    "changeBefore" TEXT NOT NULL,
    "changeAfter" TEXT NOT NULL,
    "sampleOutput" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ATTACK',
    "attemptsLeft" INTEGER NOT NULL,
    "hintUsed" BOOLEAN NOT NULL DEFAULT false,
    "breakingInput" TEXT,
    "predictInput" TEXT,
    "predictTarget" TEXT,
    "predictExpected" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "Defense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Defense_userId_problemId_createdAt_idx" ON "Defense"("userId", "problemId", "createdAt");

-- CreateIndex
CREATE INDEX "Defense_userId_status_idx" ON "Defense"("userId", "status");

-- AddForeignKey
ALTER TABLE "Defense" ADD CONSTRAINT "Defense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Defense" ADD CONSTRAINT "Defense_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Same protection as the other tables that hold user data.
ALTER TABLE "Defense" ENABLE ROW LEVEL SECURITY;
