-- Works with the same text under another author's name (a disputed or mistaken attribution)
ALTER TABLE "Work" ADD COLUMN "sameTextAs" TEXT[] DEFAULT ARRAY[]::TEXT[];
