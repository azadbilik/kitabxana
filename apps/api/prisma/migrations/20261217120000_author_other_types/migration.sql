-- Several kinds per author in place of a single second one (Bakıxanov: writer, poet and philosopher)
ALTER TABLE "Author" ADD COLUMN "otherTypes" "AuthorType"[] NOT NULL DEFAULT ARRAY[]::"AuthorType"[];
UPDATE "Author" SET "otherTypes" = ARRAY["secondType"] WHERE "secondType" IS NOT NULL;
ALTER TABLE "Author" DROP COLUMN "secondType";

-- Writers, playwrights and philosophers with twenty or more poems in the library are in the poets' list too
UPDATE "Author" SET "otherTypes" = array_append("otherTypes", 'POET')
WHERE slug IN ('refiq-zeka-xendan', 'xanimana-elibeyli', 'sebusteri', 'saiq', 'resad-mecid', 'elibala-hacizade', 'bakixanov',
  'cabbarli', 'movlud-suleymanli', 'abay-dagli', 'ordubadi', 'cavid', 'resid-efendiyev', 'sixeli-qurbanov', 'sidqi',
  'memmedquluzade', 'sevinc-nuruqizi', 'axundzade')
  AND "type" <> 'POET' AND NOT ('POET' = ANY("otherTypes"));
