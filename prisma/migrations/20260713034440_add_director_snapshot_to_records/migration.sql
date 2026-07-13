-- AlterTable
ALTER TABLE "bond_records" ADD COLUMN     "director_name" VARCHAR(200),
ADD COLUMN     "vice_director_name" VARCHAR(200);

-- AlterTable
ALTER TABLE "statement_records" ADD COLUMN     "director_name" VARCHAR(200),
ADD COLUMN     "director_signature" TEXT,
ADD COLUMN     "vice_director_name" VARCHAR(200),
ADD COLUMN     "vice_director_signature" TEXT;
