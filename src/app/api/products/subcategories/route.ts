import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

type SubCategoryImages = Record<string, string>;

/**
 * Sub-category images live on the brand (ProductCategory.subCategoryImages), keyed by
 * sub-category title, so the same title (e.g. "Greases") can have a different image per brand.
 * `update` receives the current map and returns the new one.
 */
async function updateSubCategoryImages(
  brandSlug: string,
  update: (images: SubCategoryImages) => SubCategoryImages
) {
  const brand = await prisma.productCategory.findUnique({
    where: { slug: brandSlug },
    select: { subCategoryImages: true },
  });
  if (!brand) return;

  const current = (brand.subCategoryImages || {}) as SubCategoryImages;
  await prisma.productCategory.update({
    where: { slug: brandSlug },
    data: { subCategoryImages: update({ ...current }) },
  });
}

/** Slugs of every brand that has at least one product under the given sub-category title. */
async function getBrandSlugsForCategory(title: string): Promise<string[]> {
  const rows = await prisma.product.findMany({
    where: { subCategoryTitle: { equals: title, mode: 'insensitive' } },
    select: { categorySlug: true },
    distinct: ['categorySlug'],
  });
  return rows.map((r) => r.categorySlug);
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { oldCategory, newCategory, brandSlug, image } = body;

    if (!oldCategory || !newCategory || !newCategory.trim()) {
      return NextResponse.json(
        { success: false, error: 'Both current category and new category name are required' },
        { status: 400 }
      );
    }

    const oldTitle = oldCategory.trim();
    const newTitle = newCategory.trim();
    const hasBrand = !!brandSlug && brandSlug !== 'all';

    // Brands whose images need updating: the selected brand, or (in the "All brands" view)
    // every brand that currently has products under this category.
    const brandSlugs = hasBrand ? [brandSlug] : await getBrandSlugsForCategory(oldTitle);

    const where: any = { subCategoryTitle: { equals: oldTitle, mode: 'insensitive' } };
    if (hasBrand) {
      where.categorySlug = brandSlug;
    }
    const result = await prisma.product.updateMany({
      where,
      data: { subCategoryTitle: newTitle },
    });
    const updatedCount = result.count ?? 0;

    for (const slug of brandSlugs) {
      await updateSubCategoryImages(slug, (images) => {
        const matchingKey = Object.keys(images).find(
          (k) => k.trim().toLowerCase() === oldTitle.toLowerCase()
        );
        const nextImage =
          image !== undefined ? image || '' : (matchingKey ? images[matchingKey] : '') || '';
        for (const k of Object.keys(images)) {
          if (k.trim().toLowerCase() === oldTitle.toLowerCase()) {
            delete images[k];
          }
        }
        if (nextImage) {
          images[newTitle] = nextImage;
        }
        return images;
      });
    }

    return NextResponse.json({
      success: true,
      updatedCount,
      newCategory: newTitle,
    });
  } catch (error: any) {
    console.error('Error updating subcategory:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const brand = searchParams.get('brand');
    const deleteProducts = searchParams.get('deleteProducts') === 'true';

    if (!category) {
      return NextResponse.json(
        { success: false, error: 'Category name is required' },
        { status: 400 }
      );
    }

    const title = category.trim();
    const hasBrand = !!brand && brand !== 'all';
    const where: any = {
      subCategoryTitle: { equals: title, mode: 'insensitive' },
    };

    if (hasBrand) {
      where.categorySlug = brand;
    }

    const brandSlugs = hasBrand ? [brand] : await getBrandSlugsForCategory(title);
    for (const slug of brandSlugs) {
      await updateSubCategoryImages(slug, (images) => {
        for (const k of Object.keys(images)) {
          if (k.trim().toLowerCase() === title.toLowerCase()) {
            delete images[k];
          }
        }
        return images;
      });
    }

    if (deleteProducts) {
      const result = await prisma.product.deleteMany({
        where,
      });
      return NextResponse.json({ success: true, deletedCount: result.count ?? 0 });
    } else {
      const result = await prisma.product.updateMany({
        where,
        data: {
          subCategoryTitle: null,
        },
      });
      return NextResponse.json({ success: true, clearedCount: result.count ?? 0 });
    }
  } catch (error: any) {
    console.error('Error deleting subcategory:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
