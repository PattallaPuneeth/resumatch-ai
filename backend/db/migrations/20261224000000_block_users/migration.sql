-- The admin can block a user. A blocked user keeps their data but cannot log in.
ALTER TABLE "users" ADD COLUMN "blockedAt" TIMESTAMP(3);
