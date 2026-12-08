import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { contentDispositionAttachment, contentDispositionInline } from '@/lib/utils/file';

/** Download of an Infopaket file, for Admins and the Verwalter*innen of its project. */
export async function GET(request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  try {
    const { fileId } = await params;
    const session = await auth();
    if (!session) {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const file = await db.informationPackageFile.findFirst({
      where: {
        id: fileId,
        ...(!session.user.isAdmin && {
          version: { offering: { project: { managers: { some: { id: session.user.id } } } } },
        }),
      },
      select: { data: true, mimeType: true, name: true },
    });
    if (!file) {
      return new NextResponse('File not found', { status: 404 });
    }

    const inline = new URL(request.url).searchParams.get('inline') === '1';
    return new NextResponse(file.data, {
      headers: {
        'Content-Type': file.mimeType,
        'Content-Disposition': inline ? contentDispositionInline(file.name) : contentDispositionAttachment(file.name),
      },
    });
  } catch (error) {
    console.error('Error downloading Infopaket file:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
