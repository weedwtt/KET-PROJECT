-- บ้านเลขที่/หมู่ของที่อยู่ไทยมักยาว (เช่น "18/88 อพาร์ทเม้นท์...") — ขยายเป็น 255
ALTER TABLE "students" ALTER COLUMN "address_house_no" SET DATA TYPE VARCHAR(255),
                       ALTER COLUMN "address_moo" SET DATA TYPE VARCHAR(255);
ALTER TABLE "teachers" ALTER COLUMN "address_house_no" SET DATA TYPE VARCHAR(255),
                       ALTER COLUMN "address_moo" SET DATA TYPE VARCHAR(255);
ALTER TABLE "bond_records" ALTER COLUMN "address_house_no" SET DATA TYPE VARCHAR(255),
                           ALTER COLUMN "address_moo" SET DATA TYPE VARCHAR(255);
