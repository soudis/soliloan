import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { serializeTemplateFile, templateFileDownloadName } from '@/lib/templates/template-file';
import { contentDispositionAttachment } from '@/lib/utils/file';

/**
 * GET /api/templates/[id]/file
 * Downloads the Vorlage as a soliloan-template JSON file.
 * Admins can download any row. A manager can download a Vorlage of a project they manage,
 * and a global Systemvorlage (those rows are shown in every project).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const { id } = await params;
  const template = await db.communicationTemplate.findUnique({ where: { id } });
  if (!template) {
    return new NextResponse('Not found', { status: 404 });
  }

  const isAdmin = Boolean(session.user.isAdmin);
  const managesProject =
    template.projectId != null &&
    (await db.project.count({
      where: { id: template.projectId, managers: { some: { id: session.user.id } } },
    })) > 0;
  const canDownloadGlobalSystem =
    template.isSystem && template.isGlobal && template.projectId == null && session.user.isManager;

  if (!isAdmin && !managesProject && !canDownloadGlobalSystem) {
    return new NextResponse('Not found', { status: 404 });
  }

  try {
    const body = serializeTemplateFile(template);
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': contentDispositionAttachment(templateFileDownloadName(template.name)),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Template file download error', error);
    return new NextResponse('Template file failed', { status: 500 });
  }
}
