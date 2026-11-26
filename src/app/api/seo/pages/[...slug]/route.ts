import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cleanupReplacedCloudinaryFiles, pickUpdatedFields } from '@/lib/cloudinary';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string | string[] }> }
) {
  try {
    const { slug: rawSlug } = await params;
    const slug = Array.isArray(rawSlug) ? rawSlug.join('/') : rawSlug;

    // Product detail SEO (products/<category>/<product>) lives on the Product record — it is also
    // edited from the product form — so read it from there first to avoid showing a stale Page copy.
    const slugParts = slug.split('/');
    if (slugParts[0] === 'products' && slugParts.length === 3) {
      const product = await prisma.product.findUnique({
        where: { slug: slugParts[2] },
      });

      if (product) {
        return NextResponse.json({
          success: true,
          data: {
            id: product.id,
            title: product.name,
            slug: slug,
            metaTitle: product.metaTitle,
            metaDescription: product.metaDescription,
            targetKeywords: product.targetKeywords,
            canonicalUrl: product.canonicalUrl,
            noIndex: product.noIndex || false,
            headingOptions: product.headingOptions,
            schema: product.schema,
          },
        });
      }
    }

    // Check by exact slug
    let page = await prisma.page.findUnique({
      where: { slug },
      select: {
        id: true,
        title: true,
        slug: true,
        metaTitle: true,
        metaDescription: true,
        targetKeywords: true,
        canonicalUrl: true,
        noIndex: true,
        featuredImage: true,
        ogTitle: true,
        ogDescription: true,
        ogImage: true,
        schema: true,
        headingOptions: true,
      },
    });

    // If not found and starts with blogs/, check blog post or stripped slug
    if (!page && (slug.startsWith('blogs/') || slug.startsWith('blog/'))) {
      const pureBlogSlug = slug.replace(/^(blogs|blog)\//, '');
      page = await prisma.page.findUnique({
        where: { slug: pureBlogSlug },
      });

      // If still not in Page table, check BlogPost table to generate default SEO
      if (!page) {
        const blogPost = await prisma.blogPost.findUnique({
          where: { slug: pureBlogSlug },
        });

        if (blogPost) {
          return NextResponse.json({
            success: true,
            data: {
              id: blogPost.id,
              title: blogPost.title,
              slug: slug,
              metaTitle: blogPost.title,
              metaDescription: blogPost.excerpt,
              targetKeywords: blogPost.category,
              // Must match what /api/blogs serves for an unsaved article (no canonical until saved)
              canonicalUrl: '',
              noIndex: false,
              headingOptions: 'h1',
            },
          });
        }
      }
    }

    if (!page) {
      return NextResponse.json({ success: false, error: 'Page not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: page });
  } catch (error) {
    console.error('Error fetching page SEO data:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ slug: string | string[] }> }
) {
  try {
    const { slug: rawSlug } = await params;
    const slug = Array.isArray(rawSlug) ? rawSlug.join('/') : rawSlug;

    const body = await request.json();
    const { seo } = body;

    if (!seo) {
      return NextResponse.json({ success: false, error: 'SEO data is required' }, { status: 400 });
    }

    // Product detail SEO (products/<category>/<product>) lives on the Product record, which the
    // website reads. Brand category pages (products/<category>) are Page records only.
    const parts = slug.split('/');
    if (parts[0] === 'products' && parts.length === 3) {
      const lastSlug = parts[2];
      await prisma.product.updateMany({
        where: { slug: lastSlug },
        data: {
          metaTitle: seo.metaTitle,
          metaDescription: seo.metaDescription,
          targetKeywords: seo.targetKeywords,
          canonicalUrl: seo.canonicalUrl,
          noIndex: seo.noIndex || false,
          headingOptions: seo.headingOptions,
          schema: seo.schema,
        },
      });
    }

    const existingPage = await prisma.page.findUnique({ where: { slug } });
    if (existingPage) {
      await cleanupReplacedCloudinaryFiles(pickUpdatedFields(existingPage, seo), seo);
    }

    const updatedPage = await prisma.page.upsert({
      where: { slug },
      update: {
        metaTitle: seo.metaTitle,
        metaDescription: seo.metaDescription,
        targetKeywords: seo.targetKeywords,
        canonicalUrl: seo.canonicalUrl,
        noIndex: seo.noIndex,
        featuredImage: seo.featuredImage,
        ogTitle: seo.ogTitle,
        ogDescription: seo.ogDescription,
        ogImage: seo.ogImage,
        headingOptions: seo.headingOptions,
        schema: seo.schema,
      },
      create: {
        slug,
        title: seo.metaTitle || slug.charAt(0).toUpperCase() + slug.slice(1),
        metaTitle: seo.metaTitle,
        metaDescription: seo.metaDescription,
        targetKeywords: seo.targetKeywords,
        canonicalUrl: seo.canonicalUrl,
        noIndex: seo.noIndex || false,
        featuredImage: seo.featuredImage,
        ogTitle: seo.ogTitle,
        ogDescription: seo.ogDescription,
        ogImage: seo.ogImage,
        headingOptions: seo.headingOptions,
        visibility: 'published',
        schema: seo.schema,
      },
    });

    return NextResponse.json({ success: true, data: updatedPage });
  } catch (error) {
    console.error('Error updating page SEO data:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
