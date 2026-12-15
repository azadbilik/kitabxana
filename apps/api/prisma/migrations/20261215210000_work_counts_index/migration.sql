-- Counts of works per author, per book and over the whole list read only these columns: from the
-- index alone they skip the table itself, which carries the texts
CREATE INDEX "Work_collectionId_authorId_status_id_idx" ON "Work"("collectionId", "authorId", "status", "id");
