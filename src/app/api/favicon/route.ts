import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Serves the favicon uploaded in CMS > SEO > Global SEO, so the CMS admin tab shows the same
 * icon as the website. Redirects to the uploaded file; 404 when none has been uploaded.
 */
export async function GET() {
  try {
    const config = await prisma.globalConfig.findUnique({
      where: { id: 'global' },
      select: { favicon: true },
    });
    const favicon = (config?.favicon || '').trim();
    if (!favicon) {
      return new NextResponse(null, { status: 404 });
    }
    const response = NextResponse.redirect(favicon, 307);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    console.error('Error loading favicon:', error);
    return new NextResponse(null, { status: 404 });
  }
}
