-- CreateEnum
CREATE TYPE "KbAccess" AS ENUM ('ALL', 'DEPARTMENT', 'SELECTED');

-- CreateTable
CREATE TABLE "KbSpace" (
    "id" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KbSpace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KbEditor" (
    "spaceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KbEditor_pkey" PRIMARY KEY ("spaceId","userId")
);

-- CreateTable
CREATE TABLE "KbSection" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "access" "KbAccess" NOT NULL DEFAULT 'DEPARTMENT',
    "allowedDepartmentIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "allowedUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KbSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KbPage" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KbPage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KbPageVersion" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "authorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KbPageVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KbFile" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "isImage" BOOLEAN NOT NULL DEFAULT false,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KbFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "KbSpace_departmentId_key" ON "KbSpace"("departmentId");

-- CreateIndex
CREATE INDEX "KbEditor_userId_idx" ON "KbEditor"("userId");

-- CreateIndex
CREATE INDEX "KbSection_spaceId_order_idx" ON "KbSection"("spaceId", "order");

-- CreateIndex
CREATE INDEX "KbPage_sectionId_order_idx" ON "KbPage"("sectionId", "order");

-- CreateIndex
CREATE INDEX "KbPageVersion_pageId_createdAt_idx" ON "KbPageVersion"("pageId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "KbFile_storedName_key" ON "KbFile"("storedName");

-- CreateIndex
CREATE INDEX "KbFile_pageId_idx" ON "KbFile"("pageId");

-- AddForeignKey
ALTER TABLE "KbSpace" ADD CONSTRAINT "KbSpace_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbEditor" ADD CONSTRAINT "KbEditor_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "KbSpace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbEditor" ADD CONSTRAINT "KbEditor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbSection" ADD CONSTRAINT "KbSection_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "KbSpace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbPage" ADD CONSTRAINT "KbPage_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "KbSection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbPage" ADD CONSTRAINT "KbPage_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbPageVersion" ADD CONSTRAINT "KbPageVersion_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "KbPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbPageVersion" ADD CONSTRAINT "KbPageVersion_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KbFile" ADD CONSTRAINT "KbFile_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "KbPage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
