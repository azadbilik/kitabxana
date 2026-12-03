-- A book that is one work split into parts (a novel by chapter)
ALTER TABLE "Collection" ADD COLUMN "isWhole" BOOLEAN NOT NULL DEFAULT false;
