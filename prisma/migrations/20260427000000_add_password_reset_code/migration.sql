-- AlterTable
ALTER TABLE "users" ADD COLUMN "passwordResetCode" TEXT;
ALTER TABLE "users" ADD COLUMN "passwordResetCodeExpiresAt" TIMESTAMP(3);
