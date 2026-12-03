-- AlterTable
ALTER TABLE "Department" ADD COLUMN     "directions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "email" TEXT,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "phone" TEXT;
