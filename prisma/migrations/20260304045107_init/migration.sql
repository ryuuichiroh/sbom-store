-- CreateTable
CREATE TABLE "Sbom" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sbom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SbomTag" (
    "sbomId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "SbomTag_pkey" PRIMARY KEY ("sbomId","tagId")
);

-- CreateIndex
CREATE INDEX "Sbom_name_idx" ON "Sbom"("name");

-- CreateIndex
CREATE INDEX "Sbom_approved_idx" ON "Sbom"("approved");

-- CreateIndex
CREATE UNIQUE INDEX "Sbom_name_version_key" ON "Sbom"("name", "version");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_name_key" ON "Tag"("name");

-- CreateIndex
CREATE INDEX "SbomTag_tagId_idx" ON "SbomTag"("tagId");

-- AddForeignKey
ALTER TABLE "SbomTag" ADD CONSTRAINT "SbomTag_sbomId_fkey" FOREIGN KEY ("sbomId") REFERENCES "Sbom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SbomTag" ADD CONSTRAINT "SbomTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
