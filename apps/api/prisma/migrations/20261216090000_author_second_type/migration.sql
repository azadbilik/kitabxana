-- A second kind for authors who belong in two lists (Axundzadə: playwright and philosopher)
ALTER TABLE "Author" ADD COLUMN "secondType" "AuthorType";

-- The philosophers' list, empty until now: four thinkers move to it, four are shown on both
UPDATE "Author" SET "type" = 'PHILOSOPHER' WHERE slug IN ('sebusteri', 'fezlullah-neimi', 'sems-tebrizi', 'talibov');
UPDATE "Author" SET "secondType" = 'PHILOSOPHER' WHERE slug IN ('axundzade', 'bakixanov', 'huseynzade', 'resulzade');
