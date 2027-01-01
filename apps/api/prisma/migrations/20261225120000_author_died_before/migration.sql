-- "Died before this year", for authors whose sources give no death year (the public-domain rule reads it)
ALTER TABLE "Author" ADD COLUMN "diedBefore" INTEGER;
