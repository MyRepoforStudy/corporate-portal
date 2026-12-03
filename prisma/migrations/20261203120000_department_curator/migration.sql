-- AlterTable
ALTER TABLE "Department" ADD COLUMN     "curatorEmployeeId" TEXT;

-- CreateIndex
CREATE INDEX "Department_curatorEmployeeId_idx" ON "Department"("curatorEmployeeId");

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_curatorEmployeeId_fkey" FOREIGN KEY ("curatorEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

