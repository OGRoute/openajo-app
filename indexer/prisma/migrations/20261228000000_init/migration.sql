-- CreateTable
CREATE TABLE "Circle" (
    "id" INTEGER NOT NULL,
    "creator" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "contribution" BIGINT NOT NULL,
    "deposit" BIGINT NOT NULL,
    "size" INTEGER NOT NULL,
    "periodSecs" BIGINT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" BIGINT NOT NULL,
    "currentCycle" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Circle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "circleId" INTEGER NOT NULL,
    "address" TEXT NOT NULL,
    "joinOrder" INTEGER NOT NULL,
    "depositRemaining" BIGINT NOT NULL,
    "received" BOOLEAN NOT NULL,
    "defaulted" BOOLEAN NOT NULL,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("circleId","address")
);

-- CreateTable
CREATE TABLE "Event" (
    "eventId" TEXT NOT NULL,
    "circleId" INTEGER,
    "kind" TEXT NOT NULL,
    "member" TEXT,
    "amount" BIGINT,
    "cycle" INTEGER,
    "txHash" TEXT NOT NULL,
    "ledger" INTEGER NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("eventId")
);

-- CreateTable
CREATE TABLE "Reputation" (
    "address" TEXT NOT NULL,
    "completed" INTEGER NOT NULL,
    "defaulted" INTEGER NOT NULL,

    CONSTRAINT "Reputation_pkey" PRIMARY KEY ("address")
);

-- CreateTable
CREATE TABLE "Cursor" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "lastLedger" INTEGER NOT NULL,

    CONSTRAINT "Cursor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Member_address_idx" ON "Member"("address");

-- CreateIndex
CREATE INDEX "Event_circleId_ledger_idx" ON "Event"("circleId", "ledger");

-- CreateIndex
CREATE INDEX "Event_member_idx" ON "Event"("member");

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_circleId_fkey" FOREIGN KEY ("circleId") REFERENCES "Circle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_circleId_fkey" FOREIGN KEY ("circleId") REFERENCES "Circle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

