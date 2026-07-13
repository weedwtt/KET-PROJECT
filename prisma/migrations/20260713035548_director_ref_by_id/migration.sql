/*
  Warnings:

  - You are about to drop the column `director_name` on the `bond_records` table. All the data in the column will be lost.
  - You are about to drop the column `vice_director_name` on the `bond_records` table. All the data in the column will be lost.
  - You are about to drop the column `director_name` on the `statement_records` table. All the data in the column will be lost.
  - You are about to drop the column `director_signature` on the `statement_records` table. All the data in the column will be lost.
  - You are about to drop the column `vice_director_name` on the `statement_records` table. All the data in the column will be lost.
  - You are about to drop the column `vice_director_signature` on the `statement_records` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "bond_records" DROP COLUMN "director_name",
DROP COLUMN "vice_director_name",
ADD COLUMN     "director_teacher_id" INTEGER,
ADD COLUMN     "vice_director_teacher_id" INTEGER;

-- AlterTable
ALTER TABLE "statement_records" DROP COLUMN "director_name",
DROP COLUMN "director_signature",
DROP COLUMN "vice_director_name",
DROP COLUMN "vice_director_signature",
ADD COLUMN     "director_teacher_id" INTEGER,
ADD COLUMN     "vice_director_teacher_id" INTEGER;

-- AddForeignKey
ALTER TABLE "statement_records" ADD CONSTRAINT "statement_records_vice_director_teacher_id_fkey" FOREIGN KEY ("vice_director_teacher_id") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statement_records" ADD CONSTRAINT "statement_records_director_teacher_id_fkey" FOREIGN KEY ("director_teacher_id") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bond_records" ADD CONSTRAINT "bond_records_vice_director_teacher_id_fkey" FOREIGN KEY ("vice_director_teacher_id") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bond_records" ADD CONSTRAINT "bond_records_director_teacher_id_fkey" FOREIGN KEY ("director_teacher_id") REFERENCES "teachers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
