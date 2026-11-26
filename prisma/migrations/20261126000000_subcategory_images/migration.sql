-- Brand page: editable image per sub-category group (e.g. HP Lubricants > Greases).
-- Additive only (nullable column, no data changed), safe on existing production data.

-- AlterTable
ALTER TABLE "ProductCategory" ADD COLUMN IF NOT EXISTS "subCategoryImages" JSONB DEFAULT '{}';
