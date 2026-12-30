SET search_path TO "studio";

-- CreateTable
CREATE TABLE "DmLog" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DmLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Publication" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "network" TEXT NOT NULL,
    "publishDate" TEXT,
    "publishTime" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "ownerId" TEXT,
    "emissionId" TEXT,
    "validatedBy" TEXT,
    "validatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Publication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublicationMedia" (
    "id" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT,
    "url" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PublicationMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublicationComment" (
    "id" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "authorId" TEXT,
    "authorName" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicationComment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DmLog_memberId_kind_createdAt_idx" ON "DmLog"("memberId", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "Publication_publishDate_idx" ON "Publication"("publishDate");

-- CreateIndex
CREATE INDEX "Publication_status_idx" ON "Publication"("status");

-- CreateIndex
CREATE INDEX "PublicationMedia_publicationId_idx" ON "PublicationMedia"("publicationId");

-- CreateIndex
CREATE INDEX "PublicationComment_publicationId_idx" ON "PublicationComment"("publicationId");

-- AddForeignKey
ALTER TABLE "DmLog" ADD CONSTRAINT "DmLog_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_emissionId_fkey" FOREIGN KEY ("emissionId") REFERENCES "Emission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicationMedia" ADD CONSTRAINT "PublicationMedia_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "Publication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicationComment" ADD CONSTRAINT "PublicationComment_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "Publication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Durcissement RLS et contraintes de domaine (cohérent avec la migration initiale).
REVOKE ALL ON SCHEMA "studio" FROM PUBLIC, anon, authenticated;
ALTER TABLE "studio"."DmLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "studio"."Publication" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "studio"."PublicationMedia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "studio"."PublicationComment" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "studio"."DmLog" ADD CONSTRAINT "DmLog_valid_kind" CHECK ("kind" IN ('AVAILABILITY', 'TASKS', 'PUBLISH_REVIEW', 'PUBLISH_DUE'));
ALTER TABLE "studio"."DmLog" ADD CONSTRAINT "DmLog_valid_status" CHECK ("status" IN ('SENT', 'FAILED', 'SKIPPED'));
ALTER TABLE "studio"."Publication" ADD CONSTRAINT "Publication_valid_network" CHECK ("network" IN ('INSTAGRAM', 'TIKTOK', 'YOUTUBE', 'FACEBOOK', 'X', 'LINKEDIN', 'DISCORD', 'OTHER'));
ALTER TABLE "studio"."Publication" ADD CONSTRAINT "Publication_valid_status" CHECK ("status" IN ('DRAFT', 'PREPARING', 'REVIEW', 'VALIDATED', 'SCHEDULED', 'PUBLISHED', 'CANCELED'));
ALTER TABLE "studio"."PublicationMedia" ADD CONSTRAINT "PublicationMedia_valid_kind" CHECK ("kind" IN ('IMAGE', 'VIDEO', 'THUMBNAIL', 'LINK'));
