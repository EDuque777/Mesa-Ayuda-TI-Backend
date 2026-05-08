-- AlterTable
ALTER TABLE "users" ADD COLUMN "signInVerificationCode" TEXT;
ALTER TABLE "users" ADD COLUMN "signInCodeExpiresAt" TIMESTAMP(3);
