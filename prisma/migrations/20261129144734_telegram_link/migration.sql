-- CreateTable
CREATE TABLE "TelegramLink" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "chatId" TEXT,
    "chatName" TEXT,
    "linkedAt" DATETIME,
    "codeHash" TEXT,
    "codeExpiresAt" DATETIME,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TelegramLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "TelegramLink_codeHash_key" ON "TelegramLink"("codeHash");
