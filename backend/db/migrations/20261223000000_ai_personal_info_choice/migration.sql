-- Each user decides whether AI providers may see the personal details in their resume. Off by default.
ALTER TABLE "users" ADD COLUMN "aiSharePersonalInfo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "aiShareUpdatedAt" TIMESTAMP(3);
